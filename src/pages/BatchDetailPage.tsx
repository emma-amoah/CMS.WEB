import { useState, type FormEvent } from 'react';
import { useFeedback } from '../feedback/FeedbackProvider';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ApiError, api } from '../api/client';
import type { GivingBatch, GivingRecord, GivingType, Paged } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { P } from '../auth/permissions';
import { ErrorBanner, Spinner } from '../components/Feedback';
import { Field } from '../components/Field';
import { Pagination } from '../components/Pagination';
import { RecordForm } from '../components/RecordForm';
import { useAsync } from '../hooks/useAsync';
import { formatDate, formatDateTime, formatMoney, humanize, isoDate, nullIfEmpty } from '../format';

const PAGE_SIZE = 50;
/** A closed batch can only be reopened within this long of closing (the API will enforce it later). */
const REOPEN_WINDOW_MS = 60 * 60 * 1000;

function closedTime(iso: string): number {
  // the API sends UTC; add the Z if the offset was left off so it is not read as local time
  return new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(iso) ? iso : `${iso}Z`).getTime();
}

export function BatchDetailPage() {
  const { toast, confirm, askReason } = useFeedback();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { can } = useAuth();

  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<GivingRecord | null>(null);
  const [bankedOn, setBankedOn] = useState(isoDate(new Date()));
  const [bankRef, setBankRef] = useState('');

  const batch = useAsync(() => api.get<GivingBatch>(`/giving/batches/${id}`), [id]);
  const records = useAsync(() => api.get<Paged<GivingRecord>>(`/giving/batches/${id}/records`, { page, pageSize: PAGE_SIZE }), [id, page]);
  const types = useAsync(() => api.get<Paged<GivingType>>('/giving/types', { pageSize: 100 }), []);

  function reloadAll() {
    batch.reload();
    records.reload();
  }

  async function run(action: () => Promise<unknown>, success: string) {
    try {
      await action();
      toast.success(success);
      reloadAll();
    } catch (e) {
      toast.error(e instanceof ApiError && e.status === 403 ? new Error('You do not have permission to do that.') : (e as Error));
    }
  }

  if (batch.loading && !batch.data) return <Spinner />;
  if (batch.error) return <ErrorBanner error={batch.error} onRetry={batch.reload} />;
  const b = batch.data;
  if (!b) return null;

  const isOpen = b.status === 'Open';
  const canReopen = can(P.givingReopen);
  const expired = !!b.closedAt && Date.now() - closedTime(b.closedAt) > REOPEN_WINDOW_MS;
  // Why Reopen is unavailable (null = allowed). The API will enforce the same rules later.
  const reopenBlocked = b.isBanked
    ? 'This batch is marked as banked. Remove the banked mark before reopening it.'
    : !canReopen
    ? 'Forbidden: your role is not allowed to reopen a closed batch.'
    : expired
      ? 'Forbidden: a batch cannot be reopened more than an hour after it was closed.'
      : null;
  const balanced = b.difference === 0;
  const bankable = !isOpen && !b.isBanked;

  function close() {
    void run(() => api.post(`/giving/batches/${b!.id}/close`, { rowVersion: b!.rowVersion }), 'Batch closed.');
  }

  function bank(e: FormEvent) {
    e.preventDefault();
    if (!bankedOn) return toast.error(new Error('Choose the date the money was banked.'));
    void run(
      () => api.post(`/giving/batches/${b!.id}/bank`, { rowVersion: b!.rowVersion, bankedOn, reference: nullIfEmpty(bankRef) }),
      'Batch marked as banked.'
    );
  }

  async function unbank() {
    const reason = await askReason({ title: 'Remove the banked mark?', message: 'Say why. This is logged.', confirmLabel: 'Remove mark' });
    if (reason === null) return;
    void run(() => api.post(`/giving/batches/${b!.id}/unbank`, { rowVersion: b!.rowVersion, reason }), 'Banked mark removed.');
  }

  async function reopen() {
    const reason = await askReason({ title: 'Reopen this batch?', message: 'Say why it is being reopened.', confirmLabel: 'Reopen batch' });
    if (reason === null) return;
    void run(() => api.post(`/giving/batches/${b!.id}/reopen`, { reason }), 'Batch reopened.');
  }

  async function voidRecord(r: GivingRecord) {
    const reason = await askReason({ title: 'Void this contribution?', message: `${formatMoney(r.amount, r.currency)}. Say why it is being voided.`, confirmLabel: 'Void contribution' });
    if (reason === null) return;
    void run(() => api.post(`/giving/records/${r.id}/void`, { reason, rowVersion: r.rowVersion }), 'Contribution voided.');
  }

  async function deleteBatch() {
    if (!(await confirm({ title: 'Delete this batch?', message: 'The batch and its contributions will be removed.', confirmLabel: 'Delete batch', tone: 'danger' }))) return;
    try {
      await api.del(`/giving/batches/${b!.id}`);
      toast.success('Batch deleted.');
      navigate('/giving', { replace: true });
    } catch (e) {
      toast.error(e as Error);
    }
  }

  return (
    <>
      <header className="page-header">
        <div>
          <Link to="/giving" className="small">
            ← Giving
          </Link>
          <h1>{b.description || 'Untitled batch'}</h1>
          <div className="muted">
            {formatDate(b.date)} · <span className={`badge ${isOpen ? 'badge-visitor' : 'badge-active'}`}>{b.status}</span>
            {b.isBanked && <span className="badge badge-active" style={{ marginLeft: '0.4rem' }}>Banked</span>}
            {b.closedAt && (
              <span className="small">
                {' '}
                closed {formatDateTime(b.closedAt)}
                {b.closedByName ? ` by ${b.closedByName}` : ''}
              </span>
            )}
          </div>
        </div>
        <div className="row-actions">
          {isOpen && (
            <>
              <Link to={`/giving/batches/${b.id}/edit`} className="btn">
                Edit
              </Link>
              <button type="button" className="btn btn-danger-outline" onClick={deleteBatch}>
                Delete
              </button>
            </>
          )}
          {!isOpen && (
            <button type="button" className="btn" onClick={reopen} disabled={!!reopenBlocked} title={reopenBlocked ?? undefined}>
              Reopen
            </button>
          )}
        </div>
      </header>
      {!isOpen && reopenBlocked && (
        <p className="small muted" role="note">
          {reopenBlocked}
        </p>
      )}


      {b.isBanked && (
        <div className="card" role="note">
          Banked on {formatDate(b.bankedOn)}
          {b.bankedReference ? ` · ref ${b.bankedReference}` : ''}
          {b.bankedByName ? ` · by ${b.bankedByName}` : ''}
          {canReopen && (
            <button type="button" className="btn" style={{ marginLeft: '0.75rem' }} onClick={unbank}>
              Remove mark
            </button>
          )}
        </div>
      )}

      {bankable && (
        <form className="card form narrow-form" style={{ marginBottom: '1rem' }} onSubmit={bank} noValidate>
          <h2>Mark as banked</h2>
          <p className="small muted">Counted is not the same as banked. Record it when {formatMoney(b.recordsTotal, 'GHS')} has reached the bank.</p>
          <Field label="Date banked" htmlFor="bankedOn" required>
            <input id="bankedOn" type="date" value={bankedOn} max={isoDate(new Date())} min={b.date} onChange={(e) => setBankedOn(e.target.value)} />
          </Field>
          <Field label="Reference (optional)" htmlFor="bankRef" hint="Deposit slip number or the transfer reference.">
            <input id="bankRef" value={bankRef} onChange={(e) => setBankRef(e.target.value)} maxLength={60} />
          </Field>
          <div className="form-actions">
            <button type="submit" className="btn btn-primary">
              Mark as banked
            </button>
          </div>
        </form>
      )}

      <div className="stat-grid">
        <div className="card stat">
          <div className="stat-label">Declared total</div>
          <div className="stat-value">{formatMoney(b.declaredTotal, 'GHS')}</div>
        </div>
        <div className="card stat">
          <div className="stat-label">Recorded ({b.recordCount} contributions)</div>
          <div className="stat-value">{formatMoney(b.recordsTotal, 'GHS')}</div>
        </div>
        <div className={`card stat ${balanced ? 'stat-ok' : 'stat-off'}`}>
          <div className="stat-label">Difference</div>
          <div className="stat-value">{formatMoney(b.difference, 'GHS')}</div>
          <div className="small">{balanced ? 'Balanced' : b.difference > 0 ? 'Contributions still to record' : 'Recorded more than declared'}</div>
        </div>
      </div>

      {isOpen && (
        <div className="close-bar">
          <button type="button" className="btn btn-primary" disabled={!balanced} onClick={close}>
            Close batch
          </button>
          {!balanced && <span className="small muted">Closing needs the difference to be exactly 0.</span>}
        </div>
      )}

      {isOpen && types.data && (
        <RecordForm
          key={editing?.id ?? 'new'}
          batch={b}
          types={types.data.items}
          record={editing ?? undefined}
          onSaved={() => {
            setEditing(null);
            toast.success(editing ? 'Contribution updated.' : 'Contribution added.');
            reloadAll();
          }}
          onCancel={editing ? () => setEditing(null) : undefined}
        />
      )}
      <ErrorBanner error={types.error} onRetry={types.reload} />

      <h2 className="section-title">Contributions</h2>
      <ErrorBanner error={records.error} onRetry={records.reload} />

      {records.loading && !records.data ? (
        <Spinner />
      ) : (
        records.data && (
          <div className="card table-card">
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Type</th>
                    <th>Method</th>
                    <th>Reference</th>
                    <th>Given on</th>
                    <th className="num">Amount</th>
                    {isOpen && <th aria-label="Actions" />}
                  </tr>
                </thead>
                <tbody>
                  {records.data.items.length === 0 && (
                    <tr>
                      <td colSpan={isOpen ? 6 : 5} className="empty">
                        No contributions recorded yet.
                      </td>
                    </tr>
                  )}
                  {records.data.items.map((r) => (
                    <tr key={r.id}>
                      <td>{r.givingTypeName}</td>
                      <td>{humanize(r.method)}</td>
                      <td>{r.reference ?? ''}</td>
                      <td>{formatDate(r.givenOn)}</td>
                      <td className="num">{formatMoney(r.amount, r.currency)}</td>
                      {isOpen && (
                        <td className="row-actions">
                          <button type="button" className="btn btn-small" onClick={() => setEditing(r)}>
                            Edit
                          </button>
                          <button type="button" className="btn btn-small btn-danger-outline" onClick={() => voidRecord(r)}>
                            Void
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={records.data.page} totalPages={records.data.totalPages} totalCount={records.data.totalCount} onChange={setPage} />
          </div>
        )
      )}
    </>
  );
}
