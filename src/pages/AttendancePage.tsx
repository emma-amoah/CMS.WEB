import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ApiError, api } from '../api/client';
import { fetchAll } from '../api/fetchAll';
import type { AttendanceResult, Attendee, Gathering, Member } from '../api/types';
import { ErrorBanner, Spinner, SuccessBanner } from '../components/Feedback';
import { useAsync } from '../hooks/useAsync';
import { formatDate, formatTime, humanize, utcMillis } from '../format';

/** Attendance can be changed for this long after it was first recorded; after that it is view-only. */
const EDIT_WINDOW_MS = 24 * 60 * 60 * 1000;

interface Loaded {
  gathering: Gathering;
  members: Member[];
  attendees: Attendee[];
}

/**
 * Tick everyone who was present, then save. The API replaces the whole list, so ids that are
 * already marked but not shown here (for example an archived member) are kept in `present` and
 * sent back untouched.
 */
export function AttendancePage() {
  const { id } = useParams<{ id: string }>();

  const { data, error, loading, reload } = useAsync<Loaded>(async () => {
    const [gathering, members, attendees] = await Promise.all([
      api.get<Gathering>(`/gatherings/${id}`),
      fetchAll<Member>('/members', {}, 25),
      fetchAll<Attendee>(`/gatherings/${id}/attendance`)
    ]);
    return { gathering, members, attendees };
  }, [id]);

  const [present, setPresent] = useState<Set<string>>(new Set());
  const [visitors, setVisitors] = useState('0');
  const [rowVersion, setRowVersion] = useState('');
  const [filter, setFilter] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<Error | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  // (Re)load: start from what the server has
  useEffect(() => {
    if (!data) return;
    setPresent(new Set(data.attendees.map((a) => a.memberId)));
    setVisitors(String(data.gathering.visitorCount));
    setRowVersion(data.gathering.rowVersion);
    setDirty(false);
  }, [data]);

  // Locked once attendance was first recorded more than 24 hours ago (the API will enforce this later)
  const lockedSince = useMemo(() => {
    const times = (data?.attendees ?? []).map((a) => utcMillis(a.markedAt)).filter((t) => !Number.isNaN(t));
    if (times.length === 0) return null; // nothing recorded yet, so still open
    const first = Math.min(...times);
    return Date.now() - first > EDIT_WINDOW_MS ? first : null;
  }, [data]);
  const locked = lockedSince !== null;

  const shown = useMemo(() => {
    const q = filter.trim().toLowerCase();
    const list = data?.members ?? [];
    return q ? list.filter((m) => m.fullName.toLowerCase().includes(q)) : list;
  }, [data, filter]);

  // Warn before leaving with unsaved ticks
  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  function toggle(memberId: string) {
    if (locked) return;
    setPresent((prev) => {
      const next = new Set(prev);
      if (next.has(memberId)) next.delete(memberId);
      else next.add(memberId);
      return next;
    });
    setDirty(true);
    setNotice(null);
  }

  function setShown(value: boolean) {
    if (locked) return;
    setPresent((prev) => {
      const next = new Set(prev);
      shown.forEach((m) => (value ? next.add(m.id) : next.delete(m.id)));
      return next;
    });
    setDirty(true);
    setNotice(null);
  }

  async function save() {
    if (locked) return;
    setSaveError(null);
    setNotice(null);

    const visitorCount = Number.parseInt(visitors, 10);
    if (Number.isNaN(visitorCount) || visitorCount < 0) {
      setSaveError(new Error('Visitors must be 0 or more.'));
      return;
    }

    setSaving(true);
    try {
      const result = await api.put<AttendanceResult>(`/gatherings/${id}/attendance`, {
        memberIds: Array.from(present),
        visitorCount,
        rowVersion
      });
      setRowVersion(result.rowVersion);
      setDirty(false);
      setNotice(
        `Saved: ${result.memberAttendanceCount} members and ${result.visitorCount} visitors (${result.added} added, ${result.removed} removed).`
      );
    } catch (e) {
      setSaveError(e instanceof ApiError && e.status === 403 ? new Error('Forbidden: attendance can no longer be changed for this gathering.') : (e as Error));
    } finally {
      setSaving(false);
    }
  }

  if (loading && !data) return <Spinner />;
  if (error) return <ErrorBanner error={error} onRetry={reload} />;
  if (!data) return null;

  const g = data.gathering;
  const conflict = saveError instanceof ApiError && saveError.status === 409;
  const total = present.size + (Number.parseInt(visitors, 10) || 0);

  return (
    <>
      <header className="page-header">
        <div>
          <Link to="/gatherings" className="small">
            ← Attendance
          </Link>
          <h1>{g.title}</h1>
          <div className="muted">
            {humanize(g.type)} · {formatDate(g.date)}
            {g.startTime ? ` · ${formatTime(g.startTime)}` : ''}
            {g.location ? ` · ${g.location}` : ''}
          </div>
        </div>
        <Link to={`/gatherings/${g.id}/edit`} className="btn">
          Edit details
        </Link>
      </header>

      {locked && (
        <div className="banner banner-warning" role="note">
          Attendance for this gathering was recorded more than 24 hours ago, so it is now view-only.
        </div>
      )}
      <SuccessBanner message={notice} />
      <ErrorBanner error={saveError} />
      {conflict && (
        <div className="banner banner-warning">
          Someone else saved attendance for this gathering first. Reload to see their changes, then tick again.{' '}
          <button
            type="button"
            className="btn btn-small"
            onClick={() => {
              setSaveError(null);
              reload();
            }}
          >
            Reload
          </button>
        </div>
      )}

      <div className="attendance-summary card">
        <div>
          <div className="stat-label">Members present</div>
          <div className="stat-value">{present.size}</div>
        </div>
        <div>
          <label className="stat-label" htmlFor="visitors">
            Visitors
          </label>
          <input
            id="visitors"
            className="visitor-input"
            type="number"
            min={0}
            max={100000}
            value={visitors}
            disabled={locked}
            onChange={(e) => {
              setVisitors(e.target.value);
              setDirty(true);
              setNotice(null);
            }}
          />
        </div>
        <div>
          <div className="stat-label">Total</div>
          <div className="stat-value">{total}</div>
        </div>
        <button type="button" className="btn btn-primary" disabled={locked || saving || !dirty} onClick={save}>
          {locked ? 'Locked' : saving ? 'Saving...' : dirty ? 'Save attendance' : 'Saved'}
        </button>
      </div>

      <div className="toolbar">
        <input
          type="search"
          placeholder="Find a member"
          aria-label="Find a member"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
        <button type="button" className="btn btn-small" disabled={locked} onClick={() => setShown(true)}>
          Tick all shown
        </button>
        <button type="button" className="btn btn-small" disabled={locked} onClick={() => setShown(false)}>
          Clear all shown
        </button>
      </div>

      <div className="card checklist">
        {shown.length === 0 && <div className="empty">No members match.</div>}
        {shown.map((m) => (
          <label key={m.id} className={`check-row${present.has(m.id) ? ' is-present' : ''}`}>
            <input type="checkbox" checked={present.has(m.id)} disabled={locked} onChange={() => toggle(m.id)} />
            <span>{m.fullName}</span>
            <span className="muted small">{m.membershipStatus}</span>
          </label>
        ))}
      </div>
    </>
  );
}
