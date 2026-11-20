import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { MEMBERSHIP_STATUSES, type Member, type Paged } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { ErrorBanner, Spinner, SuccessBanner } from '../components/Feedback';
import { Pagination } from '../components/Pagination';
import { useAsync } from '../hooks/useAsync';
import { formatDate } from '../format';

const PAGE_SIZE = 20;

export function MembersPage() {
  const { user, hasAnyRole } = useAuth();
  const isAdmin = hasAnyRole('Admin');

  const [searchText, setSearchText] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [archived, setArchived] = useState(false);
  const [page, setPage] = useState(1);
  const [actionError, setActionError] = useState<Error | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Wait for a pause in typing before searching
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchText.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchText]);

  const { data, error, loading, reload } = useAsync(
    () =>
      api.get<Paged<Member>>('/members', {
        page,
        pageSize: PAGE_SIZE,
        search: search || undefined,
        status: status || undefined,
        archived
      }),
    [page, search, status, archived]
  );

  // The signed-in person's own member record (404 when the account is not linked to one)
  const { data: myMember } = useAsync(() => api.get<Member>('/members/me').catch(() => null), []);
  const isSelf = (m: Member) => m.id === myMember?.id || (!!user && m.userId === user.id);

  async function archive(member: Member) {
    if (isSelf(member)) return;
    if (!window.confirm(`Archive ${member.fullName}? They can be restored later by an administrator.`)) return;
    setActionError(null);
    setNotice(null);
    try {
      await api.del(`/members/${member.id}`);
      setNotice(`${member.fullName} was archived.`);
      reload();
    } catch (e) {
      setActionError(e as Error);
    }
  }

  async function restore(member: Member) {
    setActionError(null);
    setNotice(null);
    try {
      await api.post(`/members/${member.id}/restore`);
      setNotice(`${member.fullName} was restored.`);
      reload();
    } catch (e) {
      setActionError(e as Error);
    }
  }

  return (
    <>
      <header className="page-header">
        <h1>Members</h1>
        <div className="row-actions">
          <Link to="/members/import" className="btn">
            Import CSV
          </Link>
          <Link to="/members/new" className="btn btn-primary">
            Add member
          </Link>
        </div>
      </header>

      <div className="toolbar">
        <input
          type="search"
          placeholder="Search by name, phone or email"
          aria-label="Search members"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
        />
        <select
          aria-label="Filter by status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All statuses</option>
          {MEMBERSHIP_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <label className="check">
          <input
            type="checkbox"
            checked={archived}
            onChange={(e) => {
              setArchived(e.target.checked);
              setPage(1);
            }}
          />
          Show archived
        </label>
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
                    <th>Status</th>
                    <th>Phone</th>
                    <th>Household</th>
                    <th>Joined</th>
                    <th aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {data.items.length === 0 && (
                    <tr>
                      <td colSpan={6} className="empty">
                        No members found.
                      </td>
                    </tr>
                  )}
                  {data.items.map((m) => (
                    <tr key={m.id}>
                      <td>
                        <Link to={`/members/${m.id}`}>{m.fullName}</Link>
                      </td>
                      <td>
                        <span className={`badge badge-${m.membershipStatus.toLowerCase()}`}>{m.membershipStatus}</span>
                      </td>
                      <td>{m.phone ?? ''}</td>
                      <td>{m.householdName ?? ''}</td>
                      <td>{formatDate(m.joinDate)}</td>
                      <td className="row-actions">
                        <Link to={`/members/${m.id}/edit`} className="btn btn-small">
                          Edit
                        </Link>
                        {m.isArchived ? (
                          isAdmin && (
                            <button type="button" className="btn btn-small" onClick={() => restore(m)}>
                              Restore
                            </button>
                          )
                        ) : (
                          !isSelf(m) && (
                            <button type="button" className="btn btn-small btn-danger-outline" onClick={() => archive(m)}>
                              Archive
                            </button>
                          )
                        )}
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
