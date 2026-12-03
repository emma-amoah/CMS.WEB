import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { STATUS_LABEL, type ChurchRow, type EffectiveStatus } from '../api/platformTypes';
import type { Paged } from '../api/types';
import { ErrorBanner, Spinner } from '../components/Feedback';
import { Pagination } from '../components/Pagination';
import { formatDate } from '../format';
import { useAsync } from '../hooks/useAsync';
import { StatusBadge } from './StatusBadge';

export function ChurchesPage() {
  const [searchText, setSearchText] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchText.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchText]);

  const { data, error, loading, reload } = useAsync(
    () => api.get<Paged<ChurchRow>>('/platform/churches', { page, pageSize: 20, search: search || undefined, status: status || undefined }),
    [page, search, status]
  );

  return (
    <>
      <header className="page-header">
        <h1>Churches</h1>
        <Link to="/platform/churches/new" className="btn btn-primary">
          Add church
        </Link>
      </header>

      <div className="toolbar">
        <input type="search" placeholder="Search by name, code, email or town" aria-label="Search churches" value={searchText} onChange={(e) => setSearchText(e.target.value)} />
        <select
          aria-label="Filter by status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All statuses</option>
          {(Object.keys(STATUS_LABEL) as EffectiveStatus[]).map((s) => (
            <option key={s} value={s}>
              {STATUS_LABEL[s]}
            </option>
          ))}
        </select>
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
                    <th>Church</th>
                    <th>Code</th>
                    <th>Location</th>
                    <th>Joined</th>
                    <th>Plan</th>
                    <th>Status</th>
                    <th>Paid until</th>
                    <th>Contact</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.length === 0 && (
                    <tr>
                      <td colSpan={8} className="empty">
                        No churches found.
                      </td>
                    </tr>
                  )}
                  {data.items.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <Link to={`/platform/churches/${c.id}`}>{c.name}</Link>
                        {c.isDefault && <span className="muted small"> (this database)</span>}
                      </td>
                      <td className="mono">{c.code}</td>
                      <td>{[c.town, c.region].filter(Boolean).join(', ')}</td>
                      <td>{formatDate(c.createdAt)}</td>
                      <td>
                        {c.planName} <span className="muted small">({c.billingCycle.toLowerCase()})</span>
                      </td>
                      <td>
                        <StatusBadge status={c.effectiveStatus} />
                      </td>
                      <td>{c.effectiveStatus === 'Trial' ? `Trial to ${formatDate(c.trialEndsAt)}` : c.currentPeriodEnd ? formatDate(c.currentPeriodEnd) : 'No end date'}</td>
                      <td>{c.contactName ?? c.contactEmail ?? ''}</td>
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
