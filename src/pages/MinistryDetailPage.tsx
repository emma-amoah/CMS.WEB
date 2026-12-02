import { useEffect, useState } from 'react';
import { useFeedback } from '../feedback/FeedbackProvider';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ApiError, api } from '../api/client';
import {
  MINISTRY_ROLES,
  type MemberLookup,
  type Ministry,
  type MinistryMember,
  type MinistryRole,
  type Paged
} from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { P } from '../auth/permissions';
import { ErrorBanner, Spinner } from '../components/Feedback';
import { Pagination } from '../components/Pagination';
import { useAsync } from '../hooks/useAsync';
import { formatDate } from '../format';

const PAGE_SIZE = 20;

export function MinistryDetailPage() {
  const { toast, confirm } = useFeedback();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { can } = useAuth();
  const isStaff = can(P.ministriesManage);

  const ministry = useAsync(() => api.get<Ministry>(`/ministries/${id}`), [id]);

  const [page, setPage] = useState(1);
  const [includeFormer, setIncludeFormer] = useState(false);
  const roster = useAsync(
    () => api.get<Paged<MinistryMember>>(`/ministries/${id}/members`, { page, pageSize: PAGE_SIZE, includeFormer }),
    [id, page, includeFormer]
  );

  // add-member picker
  const [query, setQuery] = useState('');
  const [matches, setMatches] = useState<MemberLookup[]>([]);
  const [pickedId, setPickedId] = useState('');
  const [newRole, setNewRole] = useState<MinistryRole>('Volunteer');
  const [lookupError, setLookupError] = useState<Error | null>(null);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setMatches([]);
      setPickedId('');
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      api
        .get<MemberLookup[]>('/members/lookup', { q })
        .then((result) => {
          if (cancelled) return;
          setLookupError(null);
          setMatches(result);
          setPickedId(result[0]?.id ?? '');
        })
        .catch((e: Error) => {
          if (!cancelled) setLookupError(e);
        });
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query]);

  // The roster is only visible to Admin, Pastor or a leader of this ministry; the API answers 403 otherwise
  const rosterForbidden = roster.error instanceof ApiError && roster.error.status === 403;

  async function run(action: () => Promise<unknown>, success: string) {
    try {
      await action();
      toast.success(success);
      roster.reload();
      ministry.reload();
    } catch (e) {
      toast.error(e as Error);
    }
  }

  function addMember() {
    if (!pickedId) return;
    const name = matches.find((m) => m.id === pickedId)?.fullName ?? 'Member';
    void run(async () => {
      await api.post(`/ministries/${id}/members`, { memberId: pickedId, role: newRole });
      setQuery('');
      setMatches([]);
      setPickedId('');
    }, `${name} was added.`);
  }

  function changeRole(m: MinistryMember, role: MinistryRole) {
    void run(
      () => api.put(`/ministries/${id}/members/${m.memberId}`, { role, rowVersion: m.rowVersion }),
      `${m.fullName} is now ${role.toLowerCase()}.`
    );
  }

  async function removeMember(m: MinistryMember) {
    if (!(await confirm({ title: 'Remove from ministry?', message: `${m.fullName} will be marked as having left. Their history is kept.`, confirmLabel: 'Remove', tone: 'danger' }))) return;
    void run(() => api.del(`/ministries/${id}/members/${m.memberId}`), `${m.fullName} was removed.`);
  }

  async function deleteMinistry() {
    if (!ministry.data) return;
    if (!(await confirm({ title: 'Delete this ministry?', message: `The ${ministry.data.name} ministry will be removed.`, confirmLabel: 'Delete ministry', tone: 'danger' }))) return;
    try {
      await api.del(`/ministries/${id}`);
      toast.success('Ministry deleted.');
      navigate('/ministries', { replace: true });
    } catch (e) {
      toast.error(e as Error);
    }
  }

  if (ministry.loading && !ministry.data) return <Spinner />;
  if (ministry.error) return <ErrorBanner error={ministry.error} onRetry={ministry.reload} />;
  const m = ministry.data;
  if (!m) return null;

  return (
    <>
      <header className="page-header">
        <div>
          <Link to={m.kind === 'SpecialGroup' ? '/ministries?kind=SpecialGroup' : '/ministries'} className="small">
            ← {m.kind === 'SpecialGroup' ? 'Special groups' : 'Ministries'}
          </Link>
          <h1>{m.name}</h1>
          <span className={`badge ${m.isActive ? 'badge-active' : 'badge-inactive'}`}>
            {m.isActive ? (m.kind === 'SpecialGroup' ? 'Ongoing' : 'Active') : m.kind === 'SpecialGroup' ? 'Completed' : 'Inactive'}
          </span>
          {m.kind === 'SpecialGroup' && m.endsOn && <span className="muted small"> · due {formatDate(m.endsOn)}</span>}
        </div>
        {isStaff && (
          <div className="row-actions">
            <Link to={`/ministries/${m.id}/edit`} className="btn">
              Edit
            </Link>
            <button type="button" className="btn btn-danger-outline" onClick={deleteMinistry}>
              Delete
            </button>
          </div>
        )}
      </header>


      <div className="card">
        <p>{m.description || <span className="muted">No description.</span>}</p>
        <p className="small muted">
          {m.activeMemberCount} active {m.activeMemberCount === 1 ? 'member' : 'members'} · Leaders:{' '}
          {m.leaders.map((l) => l.fullName).join(', ') || 'none yet'}
        </p>
      </div>

      <h2 className="section-title">Roster</h2>

      {rosterForbidden ? (
        <div className="card">
          <p className="muted">
            The roster is visible to administrators, pastors and the leaders of this ministry.
          </p>
        </div>
      ) : (
        <>
          <ErrorBanner error={roster.error} onRetry={roster.reload} />

          <div className="card add-member">
            <div className="field">
              <label htmlFor="memberSearch">Add a member</label>
              <input
                id="memberSearch"
                type="search"
                placeholder="Type at least 2 letters of a name"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="pickedMember">Member</label>
              <select id="pickedMember" value={pickedId} onChange={(e) => setPickedId(e.target.value)} disabled={matches.length === 0}>
                {matches.length === 0 && <option value="">No matches yet</option>}
                {matches.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.fullName}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="newRole">Role</label>
              <select id="newRole" value={newRole} onChange={(e) => setNewRole(e.target.value as MinistryRole)}>
                {MINISTRY_ROLES.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </div>
            <button type="button" className="btn btn-primary" disabled={!pickedId} onClick={addMember}>
              Add
            </button>
          </div>
          {lookupError && (
            <p className="small muted">
              Searching members needs an administrator, pastor or treasurer account ({lookupError.message}).
            </p>
          )}

          <div className="toolbar">
            <label className="check">
              <input
                type="checkbox"
                checked={includeFormer}
                onChange={(e) => {
                  setIncludeFormer(e.target.checked);
                  setPage(1);
                }}
              />
              Include former members
            </label>
          </div>

          {roster.loading && !roster.data ? (
            <Spinner />
          ) : (
            roster.data && (
              <div className="card table-card">
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Role</th>
                        <th>Phone</th>
                        <th>Joined</th>
                        <th aria-label="Actions" />
                      </tr>
                    </thead>
                    <tbody>
                      {roster.data.items.length === 0 && (
                        <tr>
                          <td colSpan={5} className="empty">
                            No members on the roster.
                          </td>
                        </tr>
                      )}
                      {roster.data.items.map((r) => (
                        <tr key={r.memberId} className={r.leftOn ? 'is-former' : undefined}>
                          <td>{r.fullName}</td>
                          <td>
                            {r.leftOn ? (
                              r.role
                            ) : (
                              <select
                                aria-label={`Role of ${r.fullName}`}
                                value={r.role}
                                onChange={(e) => changeRole(r, e.target.value as MinistryRole)}
                              >
                                {MINISTRY_ROLES.map((role) => (
                                  <option key={role}>{role}</option>
                                ))}
                              </select>
                            )}
                          </td>
                          <td>{r.phone ?? ''}</td>
                          <td>
                            {formatDate(r.joinedOn)}
                            {r.leftOn && <span className="muted small"> · left {formatDate(r.leftOn)}</span>}
                          </td>
                          <td className="row-actions">
                            {!r.leftOn && (
                              <button type="button" className="btn btn-small btn-danger-outline" onClick={() => removeMember(r)}>
                                Remove
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Pagination
                  page={roster.data.page}
                  totalPages={roster.data.totalPages}
                  totalCount={roster.data.totalCount}
                  onChange={setPage}
                />
              </div>
            )
          )}
        </>
      )}
    </>
  );
}
