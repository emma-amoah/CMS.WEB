import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import type { Ministry, MinistryKind, Paged } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { P } from '../auth/permissions';
import { ErrorBanner, Spinner } from '../components/Feedback';
import { Pagination } from '../components/Pagination';
import { useAsync } from '../hooks/useAsync';

const PAGE_SIZE = 20;

export function MinistriesPage() {
  const { can } = useAuth();
  const isStaff = can(P.ministriesManage);

  const [searchText, setSearchText] = useState('');
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState('');
  const [sp, setSp] = useSearchParams();
  const kind: MinistryKind = sp.get('kind') === 'SpecialGroup' ? 'SpecialGroup' : 'Ministry';
  const setKind = (k: MinistryKind) => setSp(k === 'SpecialGroup' ? { kind: k } : {}, { replace: true });
  const [page, setPage] = useState(1);
  const isGroups = kind === 'SpecialGroup';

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
        kind,
        isActive: activeFilter === '' ? undefined : activeFilter === 'active'
      }),
    [page, search, activeFilter, kind]
  );

  return (
    <>
      <header className="page-header">
        <h1>{isGroups ? 'Special groups' : 'Ministries'}</h1>
        {isStaff && (
          <Link to={`/ministries/new${isGroups ? '?kind=SpecialGroup' : ''}`} className="btn btn-primary">
            {isGroups ? 'New group' : 'New ministry'}
          </Link>
        )}
      </header>

      <div className="segmented" role="tablist" aria-label="Kind" style={{ marginBottom: '1rem' }}>
        {(['Ministry', 'SpecialGroup'] as const).map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={kind === k}
            className={kind === k ? 'active' : ''}
            onClick={() => {
              setKind(k);
              setPage(1);
            }}
          >
            {k === 'Ministry' ? 'Ministries' : 'Special groups'}
          </button>
        ))}
      </div>

      <div className="toolbar">
        <input
          type="search"
          placeholder={isGroups ? 'Search groups' : 'Search ministries'}
          aria-label="Search"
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
          <option value="inactive">{isGroups ? 'Completed only' : 'Inactive only'}</option>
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
                    <th>{isGroups ? 'Group' : 'Ministry'}</th>
                    <th>Leaders</th>
                    <th className="num">Members</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.length === 0 && (
                    <tr>
                      <td colSpan={4} className="empty">
                        {isGroups ? 'No special groups yet.' : 'No ministries found.'}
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
                          {m.isActive ? 'Active' : isGroups ? 'Completed' : 'Inactive'}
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
