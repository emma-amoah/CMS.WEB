import { Link } from 'react-router-dom';
import { fetchAll } from '../../api/fetchAll';
import { api } from '../../api/client';
import type { ChurchEvent, Dashboard, Ministry, Trends } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { P, type Permission } from '../../auth/permissions';
import { Donut, BarList } from '../../components/charts';
import { ErrorBanner, Spinner } from '../../components/Feedback';
import { Icon, type IconName } from '../../components/Icons';
import { useAsync } from '../../hooks/useAsync';
import { formatDate, isoDate } from '../../format';
import { Panel, StatCard, type Delta } from '../../components/StatCard';
import { plusDays, signed } from './dashboardUtils';

interface QuickAction {
  to: string;
  icon: IconName;
  title: string;
  sub: string;
  can?: Permission[];
}

const ACTIONS: QuickAction[] = [
  { to: '/members/new', icon: 'userPlus', title: 'Add a member', sub: 'Register someone new', can: [P.membersEdit] },
  { to: '/gatherings', icon: 'attendance', title: 'Gatherings', sub: 'Record who came', can: [P.attendanceManage] },
  { to: '/giving', icon: 'giving', title: 'Giving', sub: 'Batches and contributions', can: [P.givingManage, P.reportsView] },
  { to: '/calendar', icon: 'calendar', title: 'Church calendar', sub: 'Upcoming events' },
  { to: '/reports', icon: 'reports', title: 'Reports', sub: 'Attendance and giving totals', can: [P.reportsView, P.reportsAttendance] },
  { to: '/messages', icon: 'message', title: 'Text members', sub: 'Reminders and follow-ups', can: [P.smsSend] }
];

function EventsPanel() {
  const today = isoDate(new Date());
  const events = useAsync(() => fetchAll<ChurchEvent>('/events', { from: today, to: plusDays(60) }), [today]);
  const list = events.data ? [...events.data].sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5) : [];

  return (
    <Panel
      title="Upcoming events"
      action={
        <Link to="/calendar" className="panel-link">
          View calendar
        </Link>
      }
    >
      {events.loading && !events.data ? (
        <Spinner />
      ) : events.error ? (
        <ErrorBanner error={events.error} onRetry={events.reload} />
      ) : list.length === 0 ? (
        <p className="muted">Nothing planned in the next 60 days.</p>
      ) : (
        <ul className="event-list">
          {list.map((e) => {
            const [y, m, d] = e.date.split('-').map(Number);
            const month = new Date(y, m - 1, d).toLocaleDateString('en-GB', { month: 'short' });
            return (
              <li key={e.id}>
                <span className="date-chip">
                  <strong>{d}</strong>
                  <span>{month}</span>
                </span>
                <span className="event-text">
                  <span className="event-title">{e.title}</span>
                  <span className="small muted">{e.description ? e.description : formatDate(e.date)}</span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

function MinistriesPanel() {
  const ministries = useAsync(() => fetchAll<Ministry>('/ministries', { isActive: true }), []);
  const top = ministries.data ? [...ministries.data].sort((a, b) => b.activeMemberCount - a.activeMemberCount).slice(0, 7) : [];

  return (
    <Panel
      title="Ministries by members"
      action={
        <Link to="/ministries" className="panel-link">
          All ministries
        </Link>
      }
    >
      {ministries.loading && !ministries.data ? (
        <Spinner />
      ) : ministries.error ? (
        <ErrorBanner error={ministries.error} onRetry={ministries.reload} />
      ) : top.length === 0 ? (
        <p className="muted">No active ministries yet.</p>
      ) : (
        <BarList items={top.map((m) => ({ label: m.name, value: m.activeMemberCount, display: String(m.activeMemberCount) }))} />
      )}
    </Panel>
  );
}

export function CongregationTab({ data }: { data: Dashboard }) {
  const { can } = useAuth();
  const actions = ACTIONS.filter((a) => !a.can || can(...a.can));
  const people = data.activeMembers + data.visitors;

  // Trend lines are optional: if the API has no /reports/trends yet, the cards simply show without them
  const trends = useAsync(() => api.get<Trends>('/reports/trends', { months: 6 }).catch(() => null), []);
  const points = trends.data?.points ?? [];
  const series = (pick: (p: (typeof points)[number]) => number) => (points.length >= 2 ? points.map(pick) : undefined);
  // Change since the end of last month
  const change = (pick: (p: (typeof points)[number]) => number): Delta | null => {
    if (points.length < 2) return null;
    const diff = pick(points[points.length - 1]) - pick(points[points.length - 2]);
    return { text: `${signed(diff)} since last month`, dir: diff > 0 ? 'up' : diff < 0 ? 'down' : 'flat' };
  };

  return (
    <>
      <div className="stat-cards">
        <StatCard
          icon="members"
          tone="teal"
          label="Active members"
          value={data.activeMembers}
          note="In the directory"
          delta={change((p) => p.activeMembers)}
          spark={series((p) => p.activeMembers)}
        />
        <StatCard
          icon="userPlus"
          tone="green"
          label="Visitors"
          value={data.visitors}
          note="Not yet members"
          delta={change((p) => p.visitors)}
          spark={series((p) => p.visitors)}
        />
        <StatCard
          icon="house"
          tone="orange"
          label="Households"
          value={data.households}
          note="Families and homes"
          delta={change((p) => p.households)}
          spark={series((p) => p.households)}
        />
        <StatCard
          icon="ministries"
          tone="purple"
          label="Active ministries"
          value={data.activeMinistries}
          note={`${data.volunteersServing} volunteers serving`}
          spark={series((p) => p.activeMinistries)}
        />
      </div>

      <div className="dash-grid two">
        <Panel title="Congregation mix">
          <Donut
            label={`${data.activeMembers} members and ${data.visitors} visitors`}
            centerValue={String(people)}
            centerLabel="People"
            slices={[
              { label: 'Members', value: data.activeMembers, color: 'var(--c-teal)' },
              { label: 'Visitors', value: data.visitors, color: 'var(--c-orange)' }
            ]}
          />
        </Panel>
        <MinistriesPanel />
      </div>

      <div className="dash-grid two">
        <EventsPanel />
        <Panel title="Quick actions">
          <ul className="actions">
            {actions.map((a) => (
              <li key={a.to}>
                <Link to={a.to} className="action">
                  <span className="tile tile-blue">
                    <Icon name={a.icon} />
                  </span>
                  <span className="action-text">
                    <strong>{a.title}</strong>
                    <span className="small muted">{a.sub}</span>
                  </span>
                  <Icon name="chevronRight" />
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}
