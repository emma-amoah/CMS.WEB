import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ApiError, api } from '../api/client';
import type { GivingBatch, GivingRecord, GivingType, Paged } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { ErrorBanner, Spinner, SuccessBanner } from '../components/Feedback';
import { Pagination } from '../components/Pagination';
import { RecordForm } from '../components/RecordForm';
import { useAsync } from '../hooks/useAsync';
import { formatDate, formatDateTime, formatMoney, humanize } from '../format';

const PAGE_SIZE = 50;
/** A closed batch can only be reopened within this long of closing (the API will enforce it later). */
const REOPEN_WINDOW_MS = 60 * 60 * 1000;

function closedTime(iso: string): number {
  // the API sends UTC; add the Z if the offset was left off so it is not read as local time
  return new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(iso) ? iso : `${iso}Z`).getTime();
}

export function BatchDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { hasAnyRole } = useAuth();

  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<GivingRecord | null>(null);
  const [actionError, setActionError] = useState<Error | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const batch = useAsync(() => api.get<GivingBatch>(`/giving/batches/${id}`), [id]);
  const records = useAsync(() => api.get<Paged<GivingRecord>>(`/giving/batches/${id}/records`, { page, pageSize: PAGE_SIZE }), [id, page]);
  const types = useAsync(() => api.get<Paged<GivingType>>('/giving/types', { pageSize: 100 }), []);

  function reloadAll() {
    batch.reload();
    records.reload();
  }

  async function run(action: () => Promise<unknown>, success: string) {
    setActionError(null);
    setNotice(null);
    try {
      await action();
      setNotice(success);
      reloadAll();
    } catch (e) {
      setActionError(e instanceof ApiError && e.status === 403 ? new Error('You do not have permission to do that.') : (e as Error));
    }
  }

  if (batch.loading && !batch.data) return <Spinner />;
  if (batch.error) return <ErrorBanner error={batch.error} onRetry={batch.reload} />;
  const b = batch.data;
  if (!b) return null;

  const isOpen = b.status === 'Open';
  const isAdmin = hasAnyRole('Admin');
  const expired = !!b.closedAt && Date.now() - closedTime(b.closedAt) > REOPEN_WINDOW_MS;
  // Why Reopen is unavailable (null = allowed). The API will enforce the same rules later.
  const reopenBlocked = !isAdmin
    ? 'Forbidden: only an administrator can reopen a closed batch.'
    : expired
      ? 'Forbidden: a batch cannot be reopened more than an hour after it was closed.'
      : null;
  const balanced = b.difference === 0;

  function close() {
    void run(() => api.post(`/giving/batches/${b!.id}/close`, { rowVersion: b!.rowVersion }), 'Batch closed.');
  }

  function reopen() {
    const reason = window.prompt('Why is this batch being reopened? (at least 5 characters, this is logged)');
    if (reason === null) return;
    void run(() => api.post(`/giving/batches/${b!.id}/reopen`, { reason: reason.trim() }), 'Batch reopened.');
  }

  function voidRecord(r: GivingRecord) {
    const reason = window.prompt(
      `Void the ${formatMoney(r.amount, r.currency)} contribution?\nGive a reason (at least 5 characters):`
    );
    if (reason === null) return;
    void run(() => api.post(`/giving/records/${r.id}/void`, { reason: reason.trim(), rowVersion: r.rowVersion }), 'Contribution voided.');
  }

  async function deleteBatch() {
    if (!window.confirm('Delete this batch?')) return;
    setActionError(null);
    try {
      await api.del(`/giving/batches/${b!.id}`);
      navigate('/giving', { replace: true });
    } catch (e) {
      setActionError(e as Error);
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

      <SuccessBanner message={notice} />
      <ErrorBanner error={actionError} />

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
            setNotice(editing ? 'Contribution updated.' : 'Contribution added.');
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
