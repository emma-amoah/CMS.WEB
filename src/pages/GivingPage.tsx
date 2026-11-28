import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { BATCH_STATUSES, type GivingBatch, type Paged } from '../api/types';
import { ErrorBanner, Spinner } from '../components/Feedback';
import { Pagination } from '../components/Pagination';
import { useAsync } from '../hooks/useAsync';
import { formatDate, formatMoney } from '../format';

const PAGE_SIZE = 20;

export function GivingPage() {
  const [status, setStatus] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);

  const { data, error, loading, reload } = useAsync(
    () =>
      api.get<Paged<GivingBatch>>('/giving/batches', {
        page,
        pageSize: PAGE_SIZE,
        status: status || undefined,
        from: from || undefined,
        to: to || undefined
      }),
    [page, status, from, to]
  );

  return (
    <>
      <header className="page-header">
        <h1>Giving</h1>
        <div className="row-actions">
          <Link to="/giving/claims" className="btn">
            Mobile money
          </Link>
          <Link to="/giving/types" className="btn">
            Giving types
          </Link>
          <Link to="/giving/batches/new" className="btn btn-primary">
            New batch
          </Link>
        </div>
      </header>

      <div className="toolbar">
        <select
          aria-label="Filter by status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="">Open and closed</option>
          {BATCH_STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <label className="inline-field">
          From
          <input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} />
        </label>
        <label className="inline-field">
          To
          <input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} />
        </label>
      </div>

      <ErrorBanner error={error} onRetry={reload} />

      {loading && !data ? (
        <Spinner />
      ) : (
        data && (
          <div className="card table-card">
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Batch</th>
                    <th>Status</th>
                    <th className="num">Contributions</th>
                    <th className="num">Declared</th>
                    <th className="num">Recorded</th>
                    <th className="num">Difference</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.length === 0 && (
                    <tr>
                      <td colSpan={7} className="empty">
                        No batches found.
                      </td>
                    </tr>
                  )}
                  {data.items.map((b) => (
                    <tr key={b.id}>
                      <td>{formatDate(b.date)}</td>
                      <td>
                        <Link to={`/giving/batches/${b.id}`}>{b.description || 'Untitled batch'}</Link>
                      </td>
                      <td>
                        <span className={`badge ${b.status === 'Closed' ? 'badge-active' : 'badge-visitor'}`}>{b.status}</span>
                      </td>
                      <td className="num">{b.recordCount}</td>
                      <td className="num">{formatMoney(b.declaredTotal, 'GHS')}</td>
                      <td className="num">{formatMoney(b.recordsTotal, 'GHS')}</td>
                      <td className={`num${b.difference !== 0 ? ' text-danger' : ''}`}>{formatMoney(b.difference, 'GHS')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={data.page} totalPages={data.totalPages} totalCount={data.totalCount} onChange={setPage} />
          </div>
        )
      )}
    </>
  );
}
