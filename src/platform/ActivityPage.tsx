import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import type { ActivityDetail, ActivityLevel, ActivityLine, ChurchRow } from '../api/platformTypes';
import type { Paged } from '../api/types';
import { ErrorBanner, Spinner } from '../components/Feedback';
import { Modal } from '../components/Modal';
import { Pagination } from '../components/Pagination';
import { formatDateTime } from '../format';
import { useAsync } from '../hooks/useAsync';
import { ActivitySummaryPanel } from './ActivitySummaryPanel';

export function LevelBadge({ level }: { level: ActivityLevel }) {
  return <span className={`level-badge level-${level.toLowerCase()}`}>{level}</span>;
}

/** What churches have been doing lately, for finding out what went wrong. Filters live in the address so a view can be shared. */
export function ActivityPage() {
  const [params, setParams] = useSearchParams();
  const tenantId = params.get('church') ?? '';
  const level = params.get('level') ?? '';
  const category = params.get('category') ?? '';
  const traceId = params.get('trace') ?? '';
  const [page, setPage] = useState(1);
  const [searchText, setSearchText] = useState(params.get('q') ?? '');
  const [search, setSearch] = useState(searchText.trim());
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchText.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchText]);

  function setFilter(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
    setPage(1);
  }

  const churches = useAsync(() => api.get<Paged<ChurchRow>>('/platform/churches', { page: 1, pageSize: 100 }), []);
  const lines = useAsync(
    () =>
      api.get<Paged<ActivityLine>>('/platform/activity', {
        page,
        pageSize: 50,
        tenantId: tenantId || undefined,
        level: level || undefined,
        category: category || undefined,
        traceId: traceId || undefined,
        search: search || undefined
      }),
    [page, tenantId, level, category, traceId, search]
  );

  return (
    <>
      <header className="page-header">
        <h1>Activity</h1>
        <button type="button" className="btn" onClick={lines.reload}>
          Refresh
        </button>
      </header>
      <p className="muted">What churches did in the last few days. Pick a church to troubleshoot it; a support code from an error screen goes in the code box.</p>

      <div className="toolbar">
        <select aria-label="Church" value={tenantId} onChange={(e) => setFilter('church', e.target.value)}>
          <option value="">All churches</option>
          {(churches.data?.items ?? []).map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select aria-label="Level" value={level} onChange={(e) => setFilter('level', e.target.value)}>
          <option value="">All levels</option>
          <option value="Error">Errors</option>
          <option value="Warning">Warnings</option>
          <option value="Info">Info</option>
        </select>
        <select aria-label="Category" value={category} onChange={(e) => setFilter('category', e.target.value)}>
          <option value="">All kinds</option>
          <option value="Request">Requests</option>
          <option value="Auth">Sign-in</option>
          <option value="Data">Data changes</option>
          <option value="User">Accounts</option>
        </select>
        <input type="search" placeholder="Search action, path or person" aria-label="Search activity" value={searchText} onChange={(e) => setSearchText(e.target.value)} />
        <input
          type="search"
          className="mono"
          placeholder="Support code"
          aria-label="Support code"
          value={traceId}
          onChange={(e) => setFilter('trace', e.target.value.trim())}
        />
      </div>

      {tenantId && <ActivitySummaryPanel tenantId={tenantId} />}

      <ErrorBanner error={lines.error} onRetry={lines.reload} />
      {lines.loading && !lines.data ? (
        <Spinner />
      ) : (
        lines.data && (
          <div className="card table-card">
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>When</th>
                    <th>Level</th>
                    <th>Church</th>
                    <th>Who</th>
                    <th>What happened</th>
                    <th>Result</th>
                  </tr>
                </thead>
                <tbody>
                  {lines.data.items.length === 0 && (
                    <tr>
                      <td colSpan={6} className="empty">
                        Nothing recorded for these filters. Only the last few days are kept.
                      </td>
                    </tr>
                  )}
                  {lines.data.items.map((l) => (
                    <tr key={l.id} className="row-click" onClick={() => setOpenId(l.id)}>
                      <td className="nowrap">{formatDateTime(l.at)}</td>
                      <td>
                        <LevelBadge level={l.level} />
                      </td>
                      <td>{l.churchName ?? <span className="muted">Platform</span>}</td>
                      <td>{l.userName ?? <span className="muted">Not signed in</span>}</td>
                      <td>
                        <button type="button" className="link-button" onClick={() => setOpenId(l.id)}>
                          {l.summary}
                        </button>
                      </td>
                      <td className="nowrap">
                        {l.statusCode ?? ''}
                        {l.durationMs !== null && <span className="muted small"> · {l.durationMs} ms</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={lines.data.page} totalPages={lines.data.totalPages} totalCount={lines.data.totalCount} onChange={setPage} />
          </div>
        )
      )}

      <ActivityDetailModal id={openId} onClose={() => setOpenId(null)} onOpen={setOpenId} />
    </>
  );
}

function ActivityDetailModal({ id, onClose, onOpen }: { id: string | null; onClose: () => void; onOpen: (id: string) => void }) {
  const detail = useAsync(() => (id ? api.get<ActivityDetail>(`/platform/activity/${id}`) : Promise.resolve(null)), [id]);
  const d = detail.data;

  return (
    <Modal open={id !== null} title="Activity details" onClose={onClose} wide>
      {detail.error && <ErrorBanner error={detail.error} onRetry={detail.reload} />}
      {detail.loading && !d && <Spinner />}
      {d && (
        <>
          <dl className="plan-facts">
            <div>
              <dt>When</dt>
              <dd>{formatDateTime(d.at)}</dd>
            </div>
            <div>
              <dt>Church</dt>
              <dd>{d.churchName ?? 'Platform'}</dd>
            </div>
            <div>
              <dt>Who</dt>
              <dd>{d.userName ?? 'Not signed in'}</dd>
            </div>
            <div>
              <dt>Level</dt>
              <dd>
                <LevelBadge level={d.level} /> {d.category}
              </dd>
            </div>
            {d.method && (
              <div>
                <dt>Request</dt>
                <dd className="mono">
                  {d.method} {d.path}
                </dd>
              </div>
            )}
            {d.statusCode !== null && (
              <div>
                <dt>Result</dt>
                <dd>
                  {d.statusCode}
                  {d.durationMs !== null && ` · ${d.durationMs} ms`}
                </dd>
              </div>
            )}
            {d.traceId && (
              <div>
                <dt>Support code</dt>
                <dd className="mono">{d.traceId}</dd>
              </div>
            )}
            {d.ipAddress && (
              <div>
                <dt>IP address</dt>
                <dd className="mono">{d.ipAddress}</dd>
              </div>
            )}
            {d.userAgent && (
              <div>
                <dt>Browser</dt>
                <dd className="small">{d.userAgent}</dd>
              </div>
            )}
          </dl>
          <p>
            <strong>{d.summary}</strong>
          </p>
          {d.details && <pre className="activity-details">{d.details}</pre>}
          {d.related.length > 0 && (
            <>
              <h3>Same request</h3>
              <ul className="activity-related">
                {d.related.map((r) => (
                  <li key={r.id}>
                    <button type="button" className="link-button" onClick={() => onOpen(r.id)}>
                      {r.summary}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </Modal>
  );
}
