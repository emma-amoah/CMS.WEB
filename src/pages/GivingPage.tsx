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
  const [banked, setBanked] = useState('');
  const [page, setPage] = useState(1);
  const waiting = useAsync(() => api.get<Paged<GivingBatch>>('/giving/batches', { status: 'Closed', banked: false, pageSize: 100 }), []);

  const { data, error, loading, reload } = useAsync(
    () =>
      api.get<Paged<GivingBatch>>('/giving/batches', {
        page,
        pageSize: PAGE_SIZE,
        status: status || undefined,
        from: from || undefined,
        to: to || undefined,
        banked: banked === '' ? undefined : banked === 'yes'
      }),
    [page, status, from, to, banked]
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
        <select
          aria-label="Filter by banking"
          value={banked}
          onChange={(e) => {
            setBanked(e.target.value);
            setPage(1);
          }}
        >
          <option value="">Banked or not</option>
          <option value="no">Not banked yet</option>
          <option value="yes">Banked</option>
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

      {waiting.data && waiting.data.totalCount > 0 && (
        <div className="card" role="note">
          {waiting.data.totalCount} closed batch{waiting.data.totalCount === 1 ? '' : 'es'} counted but not banked yet (
          {formatMoney(
            waiting.data.items.reduce((sum, x) => sum + x.recordsTotal, 0),
            'GHS'
          )}
          {waiting.data.totalCount > waiting.data.items.length ? ' or more' : ''}).{' '}
          <button type="button" className="btn" onClick={() => { setBanked('no'); setStatus('Closed'); setPage(1); }}>
            Show them
          </button>
        </div>
      )}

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
                        {b.status === 'Closed' && (
                          <span className={`badge ${b.isBanked ? 'badge-active' : 'badge-error'}`} style={{ marginLeft: '0.35rem' }}>
                            {b.isBanked ? 'Banked' : 'Not banked'}
                          </span>
                        )}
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
