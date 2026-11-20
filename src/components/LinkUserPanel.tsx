import { useEffect, useState } from 'react';
import { useFeedback } from '../feedback/FeedbackProvider';
import { api } from '../api/client';
import type { Member, Paged, User } from '../api/types';
import { ErrorBanner } from './Feedback';

interface Props {
  member: Member;
  /** called after linking or unlinking so the parent reloads the member */
  onChanged: () => void;
}

/** Admin only: connect a member record to a sign-in account (or disconnect it). */
export function LinkUserPanel({ member, onChanged }: Props) {
  const { toast, confirm } = useFeedback();
  const [linked, setLinked] = useState<User | null>(null);
  const [query, setQuery] = useState('');
  const [matches, setMatches] = useState<User[]>([]);
  const [pickedId, setPickedId] = useState('');
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);

  // Show who the member is linked to
  useEffect(() => {
    if (!member.userId) {
      setLinked(null);
      return;
    }
    let cancelled = false;
    api
      .get<User>(`/users/${member.userId}`)
      .then((u) => !cancelled && setLinked(u))
      .catch(() => !cancelled && setLinked(null));
    return () => {
      cancelled = true;
    };
  }, [member.userId]);

  // Search accounts while typing
  useEffect(() => {
    const q = query.trim();
    if (member.userId || q.length < 2) {
      setMatches([]);
      setPickedId('');
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      api
        .get<Paged<User>>('/users', { search: q, pageSize: 10 })
        .then((result) => {
          if (cancelled) return;
          setMatches(result.items);
          setPickedId(result.items[0]?.id ?? '');
        })
        .catch((e: Error) => !cancelled && setError(e));
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, member.userId]);

  async function link() {
    if (!pickedId) return;
    setError(null);
    setBusy(true);
    try {
      await api.put(`/members/${member.id}/user-link`, { userId: pickedId });
      setQuery('');
      toast.success('Sign-in account linked.');
      onChanged();
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  }

  async function unlink() {
    if (!(await confirm({ title: 'Disconnect sign-in account?', message: 'This member will no longer be linked to their sign-in account.', confirmLabel: 'Disconnect', tone: 'danger' }))) return;
    setError(null);
    setBusy(true);
    try {
      await api.del(`/members/${member.id}/user-link`);
      toast.success('Sign-in account disconnected.');
      onChanged();
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card">
      <h2>Sign-in account</h2>
      <ErrorBanner error={error} />

      {member.userId ? (
        <>
          <p>
            {linked ? (
              <>
                <strong>{linked.fullName}</strong> <span className="muted">({linked.email})</span>
              </>
            ) : (
              <span className="muted">Linked</span>
            )}
          </p>
          <button type="button" className="btn btn-small btn-danger-outline" disabled={busy} onClick={unlink}>
            Unlink
          </button>
        </>
      ) : (
        <>
          <p className="muted small">Not linked. Link an account so this person can see their own profile.</p>
          <div className="field">
            <label htmlFor="userSearch">Find an account</label>
            <input
              id="userSearch"
              type="search"
              placeholder="Name or email (2+ letters)"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="userPick">Account</label>
            <select id="userPick" value={pickedId} onChange={(e) => setPickedId(e.target.value)} disabled={matches.length === 0}>
              {matches.length === 0 && <option value="">No matches yet</option>}
              {matches.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.fullName} ({u.email})
                </option>
              ))}
            </select>
          </div>
          <button type="button" className="btn btn-small btn-primary" disabled={!pickedId || busy} onClick={link}>
            Link account
          </button>
        </>
      )}
    </div>
  );
}
