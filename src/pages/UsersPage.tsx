import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { ROLE_NAMES, type Paged, type RoleName, type User } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { ErrorBanner, Spinner, SuccessBanner } from '../components/Feedback';
import { Pagination } from '../components/Pagination';
import { useAsync } from '../hooks/useAsync';
import { formatDate } from '../format';

const PAGE_SIZE = 20;

export function UsersPage() {
  const { user: me } = useAuth();

  const [searchText, setSearchText] = useState('');
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [page, setPage] = useState(1);
  const [actionError, setActionError] = useState<Error | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchText.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchText]);

  const { data, error, loading, reload } = useAsync(
    () =>
      api.get<Paged<User>>('/users', {
        page,
        pageSize: PAGE_SIZE,
        search: search || undefined,
        role: role || undefined
      }),
    [page, search, role]
  );

  async function run(action: () => Promise<unknown>, success: string) {
    setActionError(null);
    setNotice(null);
    try {
      await action();
      setNotice(success);
      reload();
    } catch (e) {
      setActionError(e as Error);
    }
  }

  function changeRole(u: User, newRole: RoleName) {
    void run(() => api.put(`/users/${u.id}/role`, { role: newRole }), `${u.fullName} is now ${newRole}.`);
  }

  function setActive(u: User, active: boolean) {
    if (!active && !window.confirm(`Deactivate ${u.fullName}? They will no longer be able to sign in.`)) return;
    void run(
      () => api.post(`/users/${u.id}/${active ? 'activate' : 'deactivate'}`),
      `${u.fullName} was ${active ? 'activated' : 'deactivated'}.`
    );
  }

  return (
    <>
      <header className="page-header">
        <h1>Users</h1>
        <Link to="/users/new" className="btn btn-primary">
          New user
        </Link>
      </header>

      <div className="toolbar">
        <input
          type="search"
          placeholder="Search by name or email"
          aria-label="Search users"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
        />
        <select
          aria-label="Filter by role"
          value={role}
          onChange={(e) => {
            setRole(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All roles</option>
          {ROLE_NAMES.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
      </div>

      <SuccessBanner message={notice} />
      <ErrorBanner error={actionError} />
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
                    <th>Name</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th>Created</th>
                    <th aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {data.items.length === 0 && (
                    <tr>
                      <td colSpan={6} className="empty">
                        No users found.
                      </td>
                    </tr>
                  )}
                  {data.items.map((u) => {
                    const isMe = u.id === me?.id;
                    return (
                      <tr key={u.id}>
                        <td>
                          {u.fullName}
                          {isMe && <span className="muted small"> (you)</span>}
                        </td>
                        <td>{u.email}</td>
                        <td>
                          <select
                            aria-label={`Role of ${u.fullName}`}
                            value={u.roles[0] ?? 'Member'}
                            disabled={isMe}
                            title={isMe ? 'You cannot change your own role' : undefined}
                            onChange={(e) => changeRole(u, e.target.value as RoleName)}
                          >
                            {ROLE_NAMES.map((r) => (
                              <option key={r}>{r}</option>
                            ))}
                          </select>
                        </td>
                        <td>
                          <span className={`badge ${u.isActive ? 'badge-active' : 'badge-inactive'}`}>
                            {u.isActive ? 'Active' : 'Deactivated'}
                          </span>
                        </td>
                        <td>{formatDate(u.createdAt)}</td>
                        <td className="row-actions">
                          {u.isActive ? (
                            <button
                              type="button"
                              className="btn btn-small btn-danger-outline"
                              disabled={isMe}
                              onClick={() => setActive(u, false)}
                            >
                              Deactivate
                            </button>
                          ) : (
                            <button type="button" className="btn btn-small" onClick={() => setActive(u, true)}>
                              Activate
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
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
