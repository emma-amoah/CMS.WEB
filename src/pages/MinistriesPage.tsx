import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import type { Ministry, Paged } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { ErrorBanner, Spinner } from '../components/Feedback';
import { Pagination } from '../components/Pagination';
import { useAsync } from '../hooks/useAsync';

const PAGE_SIZE = 20;

export function MinistriesPage() {
  const { hasAnyRole } = useAuth();
  const isStaff = hasAnyRole('Admin', 'Pastor');

  const [searchText, setSearchText] = useState('');
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchText.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchText]);

  const { data, error, loading, reload } = useAsync(
    () =>
      api.get<Paged<Ministry>>('/ministries', {
        page,
        pageSize: PAGE_SIZE,
        search: search || undefined,
        isActive: activeFilter === '' ? undefined : activeFilter === 'active'
      }),
    [page, search, activeFilter]
  );

  return (
    <>
      <header className="page-header">
        <h1>Ministries</h1>
        {isStaff && (
          <Link to="/ministries/new" className="btn btn-primary">
            New ministry
          </Link>
        )}
      </header>

      <div className="toolbar">
        <input
          type="search"
          placeholder="Search ministries"
          aria-label="Search ministries"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
        />
        <select
          aria-label="Filter by status"
          value={activeFilter}
          onChange={(e) => {
            setActiveFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="">Active and inactive</option>
          <option value="active">Active only</option>
          <option value="inactive">Inactive only</option>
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
                    <th>Ministry</th>
                    <th>Leaders</th>
                    <th className="num">Members</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.length === 0 && (
                    <tr>
                      <td colSpan={4} className="empty">
                        No ministries found.
                      </td>
                    </tr>
                  )}
                  {data.items.map((m) => (
                    <tr key={m.id}>
                      <td>
                        <Link to={`/ministries/${m.id}`}>{m.name}</Link>
                      </td>
                      <td>{m.leaders.map((l) => l.fullName).join(', ') || <span className="muted">—</span>}</td>
                      <td className="num">{m.activeMemberCount}</td>
                      <td>
                        <span className={`badge ${m.isActive ? 'badge-active' : 'badge-inactive'}`}>
                          {m.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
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
