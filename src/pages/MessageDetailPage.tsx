import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client';
import type { Paged, SmsBroadcast, SmsRecipient, SmsRecipientStatus } from '../api/types';
import { ErrorBanner, Spinner } from '../components/Feedback';
import { Pagination } from '../components/Pagination';
import { useAsync } from '../hooks/useAsync';
import { formatDateTime } from '../format';

const PAGE_SIZE = 50;

/** One sent message: progress while it is going out, then who received it and who failed. */
export function MessageDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<'' | SmsRecipientStatus>('');

  const broadcast = useAsync(() => api.get<SmsBroadcast>(`/sms/broadcasts/${id}`), [id]);
  const recipients = useAsync(
    () => api.get<Paged<SmsRecipient>>(`/sms/broadcasts/${id}/recipients`, { page, pageSize: PAGE_SIZE, status: status || undefined }),
    [id, page, status]
  );

  const finished = broadcast.data?.status === 'Completed';
  const reloadBroadcast = broadcast.reload;
  const reloadRecipients = recipients.reload;

  // The worker sends in the background, so keep checking until it is done
  useEffect(() => {
    if (!broadcast.data || finished) return;
    const timer = window.setInterval(() => {
      reloadBroadcast();
      reloadRecipients();
    }, 3000);
    return () => window.clearInterval(timer);
  }, [broadcast.data, finished, reloadBroadcast, reloadRecipients]);

  if (broadcast.loading && !broadcast.data) return <Spinner />;
  if (broadcast.error) return <ErrorBanner error={broadcast.error} onRetry={broadcast.reload} />;
  const b = broadcast.data;
  if (!b) return null;

  const done = b.sentCount + b.failedCount;
  const percent = b.recipientCount === 0 ? 100 : Math.round((done / b.recipientCount) * 100);

  return (
    <>
      <header className="page-header">
        <div>
          <Link to="/messages" className="small">
            ← Messages
          </Link>
          <h1>{b.audienceLabel}</h1>
          <div className="muted">
            {formatDateTime(b.createdAt)}
            {b.createdByName ? ` · by ${b.createdByName}` : ''} ·{' '}
            <span className={`badge ${finished ? 'badge-active' : 'badge-visitor'}`}>{b.status}</span>
          </div>
        </div>
      </header>

      <div className="card">
        <div className="small muted">Message</div>
        <p className="calendar-event-details">{b.message}</p>
      </div>

      <div className="stat-grid">
        <div className="card stat">
          <div className="stat-label">Recipients</div>
          <div className="stat-value">{b.recipientCount}</div>
        </div>
        <div className="card stat stat-ok">
          <div className="stat-label">Accepted by BMS</div>
          <div className="stat-value">{b.sentCount}</div>
        </div>
        <div className={`card stat ${b.failedCount > 0 ? 'stat-off' : ''}`}>
          <div className="stat-label">Failed</div>
          <div className="stat-value">{b.failedCount}</div>
        </div>
        {!finished && (
          <div className="card stat">
            <div className="stat-label">Waiting</div>
            <div className="stat-value">{b.pendingCount}</div>
          </div>
        )}
      </div>

      {!finished && (
        <div className="card" aria-live="polite">
          <div className="small muted">Sending... {percent}%</div>
          <progress value={done} max={Math.max(b.recipientCount, 1)} style={{ width: '100%' }} />
        </div>
      )}
      <p className="small muted">
        "Accepted" means BMS took the message for delivery. Delivery to each phone depends on the network.
      </p>

      <div className="toolbar">
        <select
          aria-label="Filter by outcome"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as '' | SmsRecipientStatus);
            setPage(1);
          }}
        >
          <option value="">Everyone</option>
          <option value="Sent">Accepted by BMS</option>
          <option value="Failed">Failed</option>
          <option value="Pending">Waiting</option>
        </select>
      </div>

      <ErrorBanner error={recipients.error} onRetry={recipients.reload} />
      {recipients.data && (
        <div className="card table-card">
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Phone</th>
                  <th>Status</th>
                  <th>Detail</th>
                </tr>
              </thead>
              <tbody>
                {recipients.data.items.length === 0 && (
                  <tr>
                    <td colSpan={4} className="empty">
                      Nobody here.
                    </td>
                  </tr>
                )}
                {recipients.data.items.map((r) => (
                  <tr key={r.id}>
                    <td>{r.recipientName}</td>
                    <td>{r.phone}</td>
                    <td>
                      <span className={`badge ${r.status === 'Sent' ? 'badge-active' : r.status === 'Failed' ? 'badge-deceased' : 'badge-visitor'}`}>
                        {r.status === 'Sent' ? 'Accepted' : r.status}
                      </span>
                    </td>
                    <td className="small">{r.status === 'Failed' ? r.error : r.sentAt ? formatDateTime(r.sentAt) : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={recipients.data.page} totalPages={recipients.data.totalPages} totalCount={recipients.data.totalCount} onChange={setPage} />
        </div>
      )}
    </>
  );
}
