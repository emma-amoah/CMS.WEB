import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import type { AttendanceSummary } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { P } from '../auth/permissions';
import { ColumnChart, PALETTE } from '../components/charts';
import { DateRangeBar } from '../components/DateRangeBar';
import { ErrorBanner, Spinner } from '../components/Feedback';
import { GivingSummarySection } from '../components/GivingSummarySection';
import { StatCard } from '../components/StatCard';
import { useAsync } from '../hooks/useAsync';
import { daysAgo, downloadCsv, formatDate, humanize, isoDate } from '../format';
import { daysInRange, periodDelta, previousRange } from './dashboard/dashboardUtils';

/** More gatherings than this are grouped by month so the chart stays readable. */
const MAX_COLUMNS = 16;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function shortDay(value: string): string {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

export function ReportsPage() {
  const { can } = useAuth();
  const canSeeAttendance = can(P.reportsAttendance);
  const canSeeGiving = can(P.reportsView);

  const [from, setFrom] = useState(daysAgo(90));
  const [to, setTo] = useState(isoDate(new Date()));
  const rangeError = from > to ? new Error('The start date must be on or before the end date.') : null;
  const days = rangeError ? 0 : daysInRange(from, to);

  const attendance = useAsync<AttendanceSummary | null>(
    () => (canSeeAttendance && !rangeError ? api.get<AttendanceSummary>('/reports/attendance-summary', { from, to }) : Promise.resolve(null)),
    [canSeeAttendance, from, to]
  );
  // The same-length period just before, for the "vs previous" lines; if it fails the comparison is left out
  const previous = useAsync<AttendanceSummary | null>(() => {
    if (!canSeeAttendance || rangeError) return Promise.resolve(null);
    return api.get<AttendanceSummary>('/reports/attendance-summary', previousRange(from, to)).catch(() => null);
  }, [canSeeAttendance, from, to]);

  function exportAttendance(data: AttendanceSummary) {
    downloadCsv(`attendance-${from}-to-${to}.csv`, [
      ['Date', 'Gathering', 'Type', 'Members', 'Visitors', 'Total'],
      ...data.gatherings.map((g) => [g.date, g.title, g.type, g.memberAttendance, g.visitors, g.totalAttendance])
    ]);
  }

  const rows = useMemo(() => (attendance.data ? [...attendance.data.gatherings].sort((a, b) => a.date.localeCompare(b.date)) : []), [attendance.data]);

  const chart = useMemo(() => {
    if (rows.length === 0) return null;
    if (rows.length <= MAX_COLUMNS) {
      return {
        title: 'Attendance per gathering',
        labels: rows.map((g) => shortDay(g.date)),
        tips: rows.map((g) => `${g.title}, ${formatDate(g.date)}`),
        members: rows.map((g) => g.memberAttendance),
        visitors: rows.map((g) => g.visitors)
      };
    }
    const byMonth = new Map<string, { members: number; visitors: number }>();
    for (const g of rows) {
      const key = g.date.slice(0, 7);
      const m = byMonth.get(key) ?? { members: 0, visitors: 0 };
      m.members += g.memberAttendance;
      m.visitors += g.visitors;
      byMonth.set(key, m);
    }
    const keys = [...byMonth.keys()].sort();
    const label = (k: string) => `${MONTHS[Number(k.slice(5, 7)) - 1]} ${k.slice(2, 4)}`;
    return {
      title: 'Attendance per month (all gatherings added together)',
      labels: keys.map(label),
      tips: keys.map(label),
      members: keys.map((k) => byMonth.get(k)!.members),
      visitors: keys.map((k) => byMonth.get(k)!.visitors)
    };
  }, [rows]);

  const data = attendance.data;
  const visitorsTotal = rows.reduce((s, g) => s + g.visitors, 0);
  const prev = previous.data;
  const prevVisitors = prev ? prev.gatherings.reduce((s, g) => s + g.visitors, 0) : 0;

  return (
    <>
      <header className="page-header">
        <div>
          <h1>Reports</h1>
          <p className="muted dash-sub">Attendance and giving for any period you choose.</p>
        </div>
      </header>

      <DateRangeBar
        from={from}
        to={to}
        onChange={(f, t) => {
          setFrom(f);
          setTo(t);
        }}
      />

      <ErrorBanner error={rangeError} />

      {canSeeAttendance && (
        <section>
          <div className="section-head">
            <h2>Attendance</h2>
            {data && data.gatherings.length > 0 && (
              <button type="button" className="btn btn-small" onClick={() => exportAttendance(data)}>
                Export CSV
              </button>
            )}
          </div>
          <ErrorBanner error={attendance.error} onRetry={attendance.reload} />
          {attendance.loading && !data ? (
            <Spinner />
          ) : (
            data && (
              <>
                <div className="stat-cards">
                  <StatCard
                    icon="calendar"
                    tone="blue"
                    label="Gatherings"
                    value={data.gatherings.length}
                    delta={prev ? periodDelta(data.gatherings.length, prev.gatherings.length, days) : null}
                    note="Held in this period"
                  />
                  <StatCard
                    icon="attendance"
                    tone="teal"
                    label="Total attendance"
                    value={data.totalAttendance}
                    delta={prev ? periodDelta(data.totalAttendance, prev.totalAttendance, days) : null}
                    note="Members and visitors"
                  />
                  <StatCard
                    icon="members"
                    tone="purple"
                    label="Average per gathering"
                    value={Math.round(data.averageAttendance)}
                    delta={prev ? periodDelta(data.averageAttendance, prev.averageAttendance, days) : null}
                    note="Total divided by gatherings"
                  />
                  <StatCard
                    icon="userPlus"
                    tone="orange"
                    label="Visitors"
                    value={visitorsTotal}
                    delta={prev ? periodDelta(visitorsTotal, prevVisitors, days) : null}
                    note="Counted across gatherings"
                  />
                </div>

                {chart && (
                  <section className="dash-card panel report-chart">
                    <div className="panel-head">
                      <h2>{chart.title}</h2>
                    </div>
                    <ColumnChart
                      label={chart.title}
                      labels={chart.labels}
                      tipTitles={chart.tips}
                      series={[
                        { name: 'Members', color: PALETTE[0], values: chart.members },
                        { name: 'Visitors', color: PALETTE[2], values: chart.visitors }
                      ]}
                    />
                  </section>
                )}

                <section className="dash-card panel table-panel report-table">
                  <div className="panel-head">
                    <h2>Gatherings in this period</h2>
                  </div>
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
                        {data.gatherings.length === 0 && (
                          <tr>
                            <td colSpan={6} className="empty">
                              No gatherings in this period.
                            </td>
                          </tr>
                        )}
                        {data.gatherings.map((g) => (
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
                      {data.gatherings.length > 0 && (
                        <tfoot>
                          <tr>
                            <th colSpan={3}>Total</th>
                            <th className="num">{data.gatherings.reduce((s, g) => s + g.memberAttendance, 0)}</th>
                            <th className="num">{visitorsTotal}</th>
                            <th className="num">{data.totalAttendance}</th>
                          </tr>
                        </tfoot>
                      )}
                    </table>
                  </div>
                </section>
              </>
            )
          )}
        </section>
      )}

      {canSeeGiving && <GivingSummarySection from={from} to={to} disabled={!!rangeError} />}
    </>
  );
}
