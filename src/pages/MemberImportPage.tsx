import { useEffect, useRef, useState, type DragEvent } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, api } from '../api/client';
import { fetchAll } from '../api/fetchAll';
import type { Household, Member, MemberInput } from '../api/types';
import { ErrorBanner, Spinner } from '../components/Feedback';
import { downloadCsv } from '../format';
import { COLUMNS, MAX_ROWS, checkDuplicates, mapHeaders, parseRows, templateRows, type HeaderCheck, type ParsedRow } from '../import/memberImport';
import { parseCsv } from '../import/parseCsv';

type Stage = 'choose' | 'preview' | 'importing' | 'done';

interface ResultRow {
  row: number;
  name: string;
  status: 'created' | 'failed' | 'skipped';
  message: string;
}

const MAX_BYTES = 2 * 1024 * 1024;
const CONCURRENCY = 4;

function describeError(e: unknown): string {
  if (e instanceof ApiError) {
    const details = Object.values(e.fieldErrors).flat();
    return details.length > 0 ? details.join(' ') : e.message;
  }
  return e instanceof Error ? e.message : 'Unexpected error.';
}

export function MemberImportPage() {
  const [stage, setStage] = useState<Stage>('choose');
  const [fileName, setFileName] = useState('');
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [header, setHeader] = useState<HeaderCheck | null>(null);
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [households, setHouseholds] = useState<Household[]>([]);
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [createHouseholds, setCreateHouseholds] = useState(true);
  const [dragging, setDragging] = useState(false);

  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [results, setResults] = useState<ResultRow[]>([]);
  const stopRef = useRef(false);

  // Leaving mid-import would leave a half-finished list
  useEffect(() => {
    if (stage !== 'importing') return;
    const handler = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [stage]);

  function reset() {
    setStage('choose');
    setFileName('');
    setHeader(null);
    setRows([]);
    setResults([]);
    setError(null);
    setNotice(null);
  }

  async function handleFile(file: File) {
    setError(null);
    setNotice(null);

    if (!/\.(csv|txt)$/i.test(file.name) && !file.type.includes('csv') && !file.type.startsWith('text/')) {
      setError(new Error('Choose a .csv file. In Excel, use Save As and pick "CSV UTF-8".'));
      return;
    }
    if (file.size > MAX_BYTES) {
      setError(new Error('That file is larger than 2 MB. Split it into smaller files.'));
      return;
    }

    const text = await file.text();
    const records = parseCsv(text);
    if (records.length < 2) {
      setError(new Error('The file needs a header row and at least one member row.'));
      return;
    }
    if (records.length - 1 > MAX_ROWS) {
      setError(new Error(`The file has ${records.length - 1} rows. Import at most ${MAX_ROWS} at a time.`));
      return;
    }

    const headerCheck = mapHeaders(records[0].cells);
    setFileName(file.name);
    setHeader(headerCheck);
    if (text.includes('�')) {
      setNotice('Some characters could not be read. Save the file as "CSV UTF-8" so names with accents come through correctly.');
    }
    if (headerCheck.missingRequired.length > 0) {
      setRows([]);
      setStage('preview');
      return;
    }

    // Look at who already exists, so duplicates are caught before anything is created
    setChecking(true);
    try {
      const [existingMembers, existingHouseholds] = await Promise.all([fetchAll<Member>('/members'), fetchAll<Household>('/households')]);
      setHouseholds(existingHouseholds);
      setRows(checkDuplicates(parseRows(records.slice(1), headerCheck.map), existingMembers));
      setStage('preview');
    } catch (e) {
      setError(e as Error);
    } finally {
      setChecking(false);
    }
  }

  function onDrop(e: DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleFile(file);
  }

  const counts = {
    ready: rows.filter((r) => r.status === 'ready').length,
    duplicate: rows.filter((r) => r.status === 'duplicate').length,
    error: rows.filter((r) => r.status === 'error').length
  };
  const toImport = rows.filter((r) => r.input && (r.status === 'ready' || (r.status === 'duplicate' && !skipDuplicates)));

  async function runImport() {
    stopRef.current = false;
    setStage('importing');
    setError(null);
    const out: ResultRow[] = [];
    setProgress({ done: 0, total: toImport.length });

    // 1) households: match by name, create the missing ones
    const ids = new Map(households.map((h) => [h.name.trim().toLowerCase(), h.id]));
    const householdFailures = new Map<string, string>();
    if (createHouseholds) {
      const missing = new Map<string, string>();
      for (const r of toImport) {
        const name = r.input?.householdName;
        if (name && !ids.has(name.toLowerCase()) && !missing.has(name.toLowerCase())) missing.set(name.toLowerCase(), name);
      }
      for (const [key, name] of missing) {
        try {
          const created = await api.post<Household>('/households', { name });
          ids.set(key, created.id);
        } catch (e) {
          householdFailures.set(key, describeError(e));
        }
      }
    }

    // 2) members, a few at a time
    let next = 0;
    let done = 0;
    const worker = async () => {
      while (!stopRef.current) {
        const index = next++;
        if (index >= toImport.length) return;
        const r = toImport[index];
        const { householdName, ...rest } = r.input!;
        const key = householdName?.toLowerCase() ?? '';
        const householdId = householdName ? (ids.get(key) ?? null) : null;

        if (householdName && !householdId && householdFailures.has(key)) {
          out.push({ row: r.row, name: r.name, status: 'failed', message: `Could not create household "${householdName}": ${householdFailures.get(key)}` });
        } else {
          const body: MemberInput = { ...rest, householdId, householdRole: householdId ? rest.householdRole : null };
          try {
            await api.post('/members', body);
            const note = householdName && !householdId ? ` Household "${householdName}" was not found, so it was left empty.` : '';
            out.push({ row: r.row, name: r.name, status: 'created', message: `Added.${note}` });
          } catch (e) {
            out.push({ row: r.row, name: r.name, status: 'failed', message: describeError(e) });
          }
        }
        done += 1;
        setProgress({ done, total: toImport.length });
      }
    };
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));

    // anything not reached (stopped) or filtered out is reported as skipped
    const handled = new Set(out.map((o) => o.row));
    for (const r of rows) {
      if (handled.has(r.row)) continue;
      const why =
        r.status === 'error'
          ? 'Not imported: fix the problems in this row.'
          : r.status === 'duplicate' && skipDuplicates
            ? `Skipped: ${r.duplicateNote}`
            : 'Not imported: stopped before this row.';
      out.push({ row: r.row, name: r.name, status: 'skipped', message: why });
    }

    out.sort((a, b) => a.row - b.row);
    setResults(out);
    setStage('done');
  }

  function downloadTemplate() {
    downloadCsv('members-template.csv', templateRows());
  }

  function downloadUnimported() {
    const byRow = new Map(rows.map((r) => [r.row, r]));
    const problems = results.filter((r) => r.status !== 'created');
    downloadCsv('members-not-imported.csv', [
      [...COLUMNS.map((c) => c.header), 'Problem'],
      ...problems.map((r) => [...COLUMNS.map((c) => byRow.get(r.row)?.raw[c.key] ?? ''), r.message])
    ]);
  }

  const created = results.filter((r) => r.status === 'created').length;
  const failed = results.filter((r) => r.status === 'failed').length;
  const skipped = results.filter((r) => r.status === 'skipped').length;
  const example = templateRows();

  return (
    <>
      <header className="page-header">
        <div>
          <Link to="/members" className="small">
            ← Members
          </Link>
          <h1>Import members</h1>
        </div>
        {stage === 'choose' && (
          <button type="button" className="btn" onClick={downloadTemplate}>
            Download template
          </button>
        )}
      </header>

      <ErrorBanner error={error} />
      {notice && <div className="banner banner-warning">{notice}</div>}

      <details className="card guide" open={stage === 'choose'}>
        <summary>How to prepare your CSV file</summary>
        <ol>
          <li>
            Start from the <button type="button" className="link-btn" onClick={downloadTemplate}>template</button> (or use your own file with the same column names) and delete the two example rows.
          </li>
          <li>The first row must be the column names. Order does not matter, and extra columns are ignored.</li>
          <li>
            Only <strong>First name</strong>, <strong>Last name</strong> and <strong>Gender</strong> are required. Leave any other cell empty and edit it later on the member's page.
          </li>
          <li>In Excel or Google Sheets, save as <strong>CSV UTF-8</strong>. Format the Phone column as Text first so the leading 0 is kept.</li>
          <li>Up to {MAX_ROWS} rows per file. Rows with problems are skipped and listed so you can fix them and import again.</li>
        </ol>

        <h2 className="section-title">What the file looks like</h2>
        <div className="table-scroll">
          <table className="sheet">
            <tbody>
              {example.map((r, i) => (
                <tr key={i} className={i === 0 ? 'sheet-head' : undefined}>
                  <td className="sheet-num">{i + 1}</td>
                  {r.map((cell, j) => (
                    <td key={j}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>

      {stage === 'choose' && (
        <label
          className={`dropzone${dragging ? ' is-dragging' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
        >
          <input
            type="file"
            accept=".csv,text/csv"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleFile(file);
              e.target.value = '';
            }}
          />
          {checking ? <Spinner label="Checking the file against existing members..." /> : (
            <>
              <strong>Choose a CSV file</strong>
              <span className="muted"> or drop it here</span>
            </>
          )}
        </label>
      )}

      {stage === 'preview' && header && (
        <>
          <div className="card">
            <div className="section-head">
              <h2>{fileName}</h2>
              <button type="button" className="btn btn-small" onClick={reset}>
                Choose a different file
              </button>
            </div>

            {header.missingRequired.length > 0 ? (
              <div className="banner banner-error">
                <div>
                  <strong>Missing column{header.missingRequired.length > 1 ? 's' : ''}: {header.missingRequired.join(', ')}.</strong>
                  <div className="small">Add {header.missingRequired.length > 1 ? 'them' : 'it'} to the first row of your file and choose it again.</div>
                </div>
              </div>
            ) : (
              <>
                <div className="import-summary">
                  <span className="badge badge-active">{counts.ready} ready</span>
                  <span className="badge badge-visitor">{counts.duplicate} possible duplicate{counts.duplicate === 1 ? '' : 's'}</span>
                  <span className="badge badge-error">{counts.error} with problems</span>
                </div>
                {header.ignored.length > 0 && <p className="small muted">Ignored columns: {header.ignored.join(', ')}</p>}

                <div className="import-options">
                  <label className="check">
                    <input type="checkbox" checked={skipDuplicates} onChange={(e) => setSkipDuplicates(e.target.checked)} />
                    Skip possible duplicates (same first and last name as an existing member or an earlier row)
                  </label>
                  <label className="check">
                    <input type="checkbox" checked={createHouseholds} onChange={(e) => setCreateHouseholds(e.target.checked)} />
                    Create households that do not exist yet
                  </label>
                </div>
              </>
            )}
          </div>

          {rows.length > 0 && (
            <div className="card table-card">
              <div className="table-scroll preview-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Row</th>
                      <th>Name</th>
                      <th>Gender</th>
                      <th>Phone</th>
                      <th>Email</th>
                      <th>Household</th>
                      <th>Result</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.row} className={r.status === 'error' ? 'row-error' : undefined}>
                        <td>{r.row}</td>
                        <td>{r.name || <span className="muted">—</span>}</td>
                        <td>{r.raw.gender}</td>
                        <td>{r.raw.phone}</td>
                        <td>{r.raw.email}</td>
                        <td>{r.raw.household}</td>
                        <td className="wrap">
                          {r.status === 'ready' && <span className="badge badge-active">Ready</span>}
                          {r.status === 'duplicate' && (
                            <>
                              <span className="badge badge-visitor">Possible duplicate</span> <span className="small muted">{r.duplicateNote}</span>
                            </>
                          )}
                          {r.status === 'error' && <span className="small text-danger">{r.errors.join(' ')}</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {rows.length > 0 && (
            <div className="form-actions">
              <button type="button" className="btn btn-primary" disabled={toImport.length === 0} onClick={runImport}>
                Import {toImport.length} member{toImport.length === 1 ? '' : 's'}
              </button>
              <button type="button" className="btn" onClick={reset}>
                Cancel
              </button>
            </div>
          )}
        </>
      )}

      {stage === 'importing' && (
        <div className="card">
          <h2>Importing...</h2>
          <progress value={progress.done} max={Math.max(progress.total, 1)} className="progress" />
          <p className="small muted">
            {progress.done} of {progress.total} done. Keep this page open.
          </p>
          <button type="button" className="btn btn-small btn-danger-outline" onClick={() => (stopRef.current = true)}>
            Stop
          </button>
        </div>
      )}

      {stage === 'done' && (
        <>
          <div className="card">
            <h2>Import finished</h2>
            <div className="import-summary">
              <span className="badge badge-active">{created} added</span>
              {failed > 0 && <span className="badge badge-error">{failed} failed</span>}
              {skipped > 0 && <span className="badge badge-visitor">{skipped} not imported</span>}
            </div>
            <div className="form-actions">
              <Link to="/members" className="btn btn-primary">
                View members
              </Link>
              {failed + skipped > 0 && (
                <button type="button" className="btn" onClick={downloadUnimported}>
                  Download rows not imported
                </button>
              )}
              <button type="button" className="btn" onClick={reset}>
                Import another file
              </button>
            </div>
          </div>

          {failed + skipped > 0 && (
            <div className="card table-card">
              <div className="table-scroll preview-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Row</th>
                      <th>Name</th>
                      <th>Outcome</th>
                    </tr>
                  </thead>
                  <tbody>
                    {results
                      .filter((r) => r.status !== 'created')
                      .map((r) => (
                        <tr key={r.row} className={r.status === 'failed' ? 'row-error' : undefined}>
                          <td>{r.row}</td>
                          <td>{r.name}</td>
                          <td className="wrap">
                            <span className={r.status === 'failed' ? 'text-danger' : 'muted'}>{r.message}</span>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </>
  );
}
