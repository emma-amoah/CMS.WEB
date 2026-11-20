import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import type { AttendanceSummary, Dashboard } from '../../api/types';
import { BarList, LineChart, PALETTE } from '../../components/charts';
import { ErrorBanner, Spinner } from '../../components/Feedback';
import { useAsync } from '../../hooks/useAsync';
import { formatDate, humanize, isoDate } from '../../format';
import { Panel, PeriodToggle, StatCard, type Delta } from '../../components/StatCard';
import { lastMonths, signed } from './dashboardUtils';

const MONTHS_12 = lastMonths(12);

export function AttendanceTab({ data }: { data: Dashboard }) {
  const [period, setPeriod] = useState<6 | 12>(6);
  const summary = useAsync(
    () => api.get<AttendanceSummary>('/reports/attendance-summary', { from: MONTHS_12[0].from, to: isoDate(new Date()) }),
    []
  );

  const view = useMemo(() => {
    const rows = summary.data?.gatherings ?? [];
    const months = MONTHS_12.slice(-period);
    const buckets = months.map((m) => {
      const inMonth = rows.filter((r) => r.date.slice(0, 7) === m.key);
      return {
        label: m.label,
        members: inMonth.reduce((s, r) => s + r.memberAttendance, 0),
        visitors: inMonth.reduce((s, r) => s + r.visitors, 0),
        gatherings: inMonth.length
      };
    });
    const since = months[0].from;
    const inPeriod = rows.filter((r) => r.date >= since);
    const byType = new Map<string, { total: number; count: number }>();
    for (const r of inPeriod) {
      const t = byType.get(r.type) ?? { total: 0, count: 0 };
      t.total += r.totalAttendance;
      t.count += 1;
      byType.set(r.type, t);
    }
    const sundays = [...rows].filter((r) => r.type === 'SundayService').sort((a, b) => a.date.localeCompare(b.date));
    const recent = [...rows].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
    return { buckets, inPeriod, byType, sundays, recent };
  }, [summary.data, period]);

  if (summary.loading && !summary.data) return <Spinner />;
  if (summary.error) return <ErrorBanner error={summary.error} onRetry={summary.reload} />;

  const { buckets, inPeriod, byType, sundays, recent } = view;
  const totalPeriod = inPeriod.reduce((s, r) => s + r.totalAttendance, 0);
  const visitorsPeriod = inPeriod.reduce((s, r) => s + r.visitors, 0);

  const sundayTotals = sundays.slice(-12).map((r) => r.totalAttendance);
  let sundayDelta: Delta | null = null;
  if (sundayTotals.length >= 2) {
    const diff = sundayTotals[sundayTotals.length - 1] - sundayTotals[sundayTotals.length - 2];
    sundayDelta = { text: `${signed(diff)} vs previous service`, dir: diff > 0 ? 'up' : diff < 0 ? 'down' : 'flat' };
  }

  return (
    <>
      <div className="stat-cards">
        <StatCard
          icon="attendance"
          tone="teal"
          label="Avg Sunday attendance"
          value={Math.round(data.averageSundayAttendance)}
          delta={sundayDelta}
          note="Sunday services"
          spark={sundayTotals}
        />
        <StatCard
          icon="calendar"
          tone="blue"
          label="Gatherings (30 days)"
          value={data.gatheringsLast30Days}
          note="Held in the last 30 days"
          spark={buckets.map((b) => b.gatherings)}
        />
        <StatCard
          icon="members"
          tone="purple"
          label="Total attendance"
          value={totalPeriod}
          note={`Last ${period} months`}
          spark={buckets.map((b) => b.members + b.visitors)}
        />
        <StatCard
          icon="userPlus"
          tone="orange"
          label="Visitors"
          value={visitorsPeriod}
          note={`Last ${period} months`}
          spark={buckets.map((b) => b.visitors)}
        />
      </div>

      <div className="dash-grid wide">
        <Panel title="Attendance by month" action={<PeriodToggle value={period} onChange={setPeriod} />}>
          {inPeriod.length === 0 ? (
            <p className="muted">No attendance recorded in this period yet.</p>
          ) : (
            <LineChart
              label={`Members and visitors per month over the last ${period} months`}
              labels={buckets.map((b) => b.label)}
              series={[
                { name: 'Members', color: PALETTE[0], values: buckets.map((b) => b.members) },
                { name: 'Visitors', color: PALETTE[2], values: buckets.map((b) => b.visitors) }
              ]}
            />
          )}
        </Panel>
        <Panel title="Average by gathering type">
          {byType.size === 0 ? (
            <p className="muted">Nothing to show yet.</p>
          ) : (
            <BarList
              color="var(--c-blue)"
              items={[...byType.entries()]
                .map(([type, t]) => ({ label: humanize(type), value: t.total / t.count, display: (t.total / t.count).toFixed(0), note: `(${t.count})` }))
                .sort((a, b) => b.value - a.value)}
            />
          )}
          {byType.size > 0 && <p className="small muted panel-note">Figure in brackets: gatherings held.</p>}
        </Panel>
      </div>

      <section className="dash-card panel table-panel">
        <div className="panel-head">
          <h2>Recent gatherings</h2>
          <Link to="/gatherings" className="panel-link">
            View all
          </Link>
        </div>
        {recent.length === 0 ? (
          <p className="muted padded">No gatherings in the last 12 months.</p>
        ) : (
          <div className="table-scroll">
            <table className="dash-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Gathering</th>
                  <th>Type</th>
                  <th className="num">Members</th>
                  <th className="num">Visitors</th>
                  <th className="num">Total</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((g) => (
                  <tr key={g.gatheringId}>
                    <td>{formatDate(g.date)}</td>
                    <td>
                      <Link to={`/gatherings/${g.gatheringId}/attendance`}>{g.title}</Link>
                    </td>
                    <td>{humanize(g.type)}</td>
                    <td className="num">{g.memberAttendance}</td>
                    <td className="num">{g.visitors}</td>
                    <td className="num">
                      <strong>{g.totalAttendance}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
