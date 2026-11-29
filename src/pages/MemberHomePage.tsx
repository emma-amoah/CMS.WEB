import { Link } from 'react-router-dom';
import { api } from '../api/client';
import type { Announcement, ChurchEvent, GiftClaim, Paged } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { ErrorBanner, Spinner } from '../components/Feedback';
import { useAsync } from '../hooks/useAsync';
import { formatDate, formatMoney, isoDate } from '../format';
import { GiftStatusBadge } from './GiftClaimsPage';

const EVENT_DAYS = 60;
const EVENT_COUNT = 5;
const ANNOUNCEMENT_COUNT = 5;

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

/** "2026-12-06" as a small day / month tile; parsed by hand so the time zone cannot move the day. */
function DateTile({ date }: { date: string }) {
  const [y, m, d] = date.split('-').map(Number);
  const month = new Date(y, m - 1, d).toLocaleDateString('en-GB', { month: 'short' });
  return (
    <span className="home-date" aria-hidden="true">
      <strong>{d}</strong>
      <span>{month}</span>
    </span>
  );
}

function Announcements() {
  const items = useAsync(() => api.get<Paged<Announcement>>('/announcements', { page: 1, pageSize: ANNOUNCEMENT_COUNT }), []);
  // Nothing to say, nothing to show: the card only appears when there is a notice (or something went wrong)
  if (items.loading && !items.data) return null;
  if (!items.error && items.data?.items.length === 0) return null;

  return (
    <section className="card home-announcements" aria-labelledby="home-announcements">
      <h2 id="home-announcements">Announcements</h2>
      <ErrorBanner error={items.error} onRetry={items.reload} />
      <div className="announce-stack">
        {items.data?.items.map((a, i) => (
          <details key={a.id} className="announce" open={i === 0}>
            <summary>
              <span className="announce-title">{a.title}</span>
              {a.isPinned && <span className="badge badge-active">Pinned</span>}
              <span className="muted small">{formatDate(a.audit.createdAt)}</span>
            </summary>
            <p className="announce-body">{a.body}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

function UpcomingEvents() {
  const from = new Date();
  const to = new Date();
  to.setDate(to.getDate() + EVENT_DAYS);
  const events = useAsync(
    () => api.get<Paged<ChurchEvent>>('/events', { from: isoDate(from), to: isoDate(to), page: 1, pageSize: EVENT_COUNT }),
    []
  );

  return (
    <section className="card" aria-labelledby="home-events">
      <div className="give-row">
        <h2 id="home-events">Coming up</h2>
        <Link to="/calendar" className="btn btn-small">
          Calendar
        </Link>
      </div>
      <ErrorBanner error={events.error} onRetry={events.reload} />
      {events.loading && !events.data ? (
        <Spinner />
      ) : events.data && events.data.items.length === 0 ? (
        <p className="muted">Nothing is on the calendar for the next {EVENT_DAYS} days.</p>
      ) : (
        <ul className="home-list">
          {events.data?.items.map((e) => (
            <li key={e.id}>
              <DateTile date={e.date} />
              <span className="home-list-text">
                <strong>{e.title}</strong>
                <span className="muted small">{e.description ? e.description : formatDate(e.date)}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function MyRecentGifts() {
  const gifts = useAsync(() => api.get<Paged<GiftClaim>>('/giving/claims/mine', { page: 1, pageSize: 3 }), []);

  return (
    <section className="card" aria-labelledby="home-gifts">
      <div className="give-row">
        <h2 id="home-gifts">My recent gifts</h2>
        <Link to="/give" className="btn btn-small btn-primary">
          Give
        </Link>
      </div>
      <ErrorBanner error={gifts.error} onRetry={gifts.reload} />
      {gifts.loading && !gifts.data ? (
        <Spinner />
      ) : gifts.data && gifts.data.items.length === 0 ? (
        <p className="muted">Gifts you report by mobile money will show here once the treasurer has seen them.</p>
      ) : (
        <ul className="home-list">
          {gifts.data?.items.map((g) => (
            <li key={g.id}>
              <span className="home-list-text">
                <strong>
                  {g.givingTypeName} · {formatMoney(g.amount, 'GHS')}
                </strong>
                <span className="muted small">{formatDate(g.sentOn)}</span>
              </span>
              <GiftStatusBadge status={g.status} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** What a member sees first: what is coming up, and where their gifts stand. */
export function MemberHomePage() {
  const { user } = useAuth();
  const first = user?.fullName.split(/\s+/)[0] ?? '';

  return (
    <>
      <header className="page-header">
        <h1>
          {greeting()}
          {first ? `, ${first}` : ''}
        </h1>
      </header>

      <Announcements />

      <div className="home-grid">
        <UpcomingEvents />
        <MyRecentGifts />
      </div>
    </>
  );
}
