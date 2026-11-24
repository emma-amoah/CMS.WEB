import { api } from '../api/client';
import type { GivingSummary, GivingTimeline } from '../api/types';
import { useAsync } from '../hooks/useAsync';
import { downloadCsv, formatMoney } from '../format';
import { daysInRange, periodDelta, previousRange } from '../pages/dashboard/dashboardUtils';
import { TimelineChart } from './charts';
import { ErrorBanner, Spinner } from './Feedback';
import { Panel, StatCard } from './StatCard';

interface Props {
  from: string;
  to: string;
  /** true while the chosen range is invalid, so no request is made */
  disabled?: boolean;
}

/** Totals of giving by type for a date range (no individual contributions), compared with the period before it, with CSV export. */
export function GivingSummarySection({ from, to, disabled = false }: Props) {
  const giving = useAsync<GivingSummary | null>(
    () => (disabled ? Promise.resolve(null) : api.get<GivingSummary>('/reports/giving-summary', { from, to })),
    [from, to, disabled]
  );
  // The same-length period just before; if it fails the comparison is simply left out
  const previous = useAsync<GivingSummary | null>(() => {
    if (disabled) return Promise.resolve(null);
    const p = previousRange(from, to);
    return api.get<GivingSummary>('/reports/giving-summary', p).catch(() => null);
  }, [from, to, disabled]);

  const timeline = useAsync<GivingTimeline | null>(
    () => (disabled ? Promise.resolve(null) : api.get<GivingTimeline>('/reports/giving-timeline', { from, to }).catch(() => null)),
    [from, to, disabled]
  );
  const chartPoints = (timeline.data?.points ?? []).map((p) => {
    const [y, m, d] = p.date.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    const short = date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
    const long = date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
    return { label: short, tip: timeline.data?.bucket === 'week' ? `Week of ${short}` : long, value: p.total };
  });

  function exportCsv(data: GivingSummary) {
    downloadCsv(`giving-${from}-to-${to}.csv`, [
      ['Giving type', 'Contributions', `Total (${data.currency})`],
      ...data.types.map((t) => [t.givingType, t.recordCount, t.totalAmount.toFixed(2)]),
      ['Grand total', data.types.reduce((s, t) => s + t.recordCount, 0), data.grandTotal.toFixed(2)]
    ]);
  }

  const data = giving.data;
  const types = data ? [...data.types].sort((a, b) => b.totalAmount - a.totalAmount) : [];
  const withMoney = types.filter((t) => t.totalAmount > 0);
  const max = Math.max(1, ...types.map((t) => t.totalAmount));
  const contributions = types.reduce((s, t) => s + t.recordCount, 0);
  const days = daysInRange(from, to);
  const money = (n: number) => formatMoney(n, data?.currency ?? 'GHS');

  return (
    <section>
      <div className="section-head">
        <h2>Giving</h2>
        {data && data.types.length > 0 && (
          <button type="button" className="btn btn-small" onClick={() => exportCsv(data)}>
            Export CSV
          </button>
        )}
      </div>
      <ErrorBanner error={giving.error} onRetry={giving.reload} />

      {giving.loading && !data ? (
        <Spinner />
      ) : (
        data && (
          <>
            <div className="stat-cards">
              <StatCard
                icon="giving"
                tone="teal"
                label="Total given"
                value={money(data.grandTotal)}
                delta={previous.data ? periodDelta(data.grandTotal, previous.data.grandTotal, days) : null}
                note={`For the ${days} days shown`}
              />
              <StatCard icon="reports" tone="blue" label="Contributions" value={contributions} note="Recorded in this period" />
              <StatCard
                icon="trendUp"
                tone="orange"
                label="Average contribution"
                value={contributions > 0 ? money(data.grandTotal / contributions) : money(0)}
                note="Total divided by contributions"
              />
              <StatCard
                icon="calendar"
                tone="purple"
                label="Biggest type"
                value={withMoney[0] ? withMoney[0].givingType : 'None'}
                note={withMoney[0] ? `${((withMoney[0].totalAmount / data.grandTotal) * 100).toFixed(0)}% of the total` : 'Nothing recorded yet'}
              />
            </div>

            <Panel title={timeline.data?.bucket === 'week' ? 'Giving each week' : 'Giving each day'} className="dash-card-gap">
              {timeline.loading && !timeline.data ? (
                <Spinner />
              ) : chartPoints.length === 0 ? (
                <p className="muted">{timeline.data ? 'Nothing to show yet.' : 'The chart is not available right now.'}</p>
              ) : (
                <TimelineChart
                  label="Giving over the chosen period"
                  points={chartPoints}
                  format={money}
                  formatAxis={(n) => new Intl.NumberFormat('en-GH', { notation: 'compact', maximumFractionDigits: 1 }).format(n)}
                />
              )}
            </Panel>

            <div className="dash-grid">
              <section className="dash-card panel table-panel flush-top">
                <div className="panel-head">
                  <h2>By giving type</h2>
                </div>
                <div className="table-scroll">
                  <table className="dash-table">
                    <thead>
                      <tr>
                        <th>Giving type</th>
                        <th className="num">Contributions</th>
                        <th className="num">Total</th>
                        <th className="share-col">Share</th>
                      </tr>
                    </thead>
                    <tbody>
                      {types.length === 0 && (
                        <tr>
                          <td colSpan={4} className="empty">
                            No giving recorded in this period.
                          </td>
                        </tr>
                      )}
                      {types.map((t) => (
                        <tr key={t.givingTypeId}>
                          <td>{t.givingType}</td>
                          <td className="num">{t.recordCount}</td>
                          <td className="num">{money(t.totalAmount)}</td>
                          <td className="share-col">
                            <div className="share-cell">
                              <div className="hbar">
                                <div className="hbar-fill" style={{ width: `${(t.totalAmount / max) * 100}%` }} />
                              </div>
                              <span className="small muted">
                                {data.grandTotal > 0 ? `${((t.totalAmount / data.grandTotal) * 100).toFixed(0)}%` : '0%'}
                              </span>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    {types.length > 0 && (
                      <tfoot>
                        <tr>
                          <th>Total</th>
                          <th className="num">{contributions}</th>
                          <th className="num">{money(data.grandTotal)}</th>
                          <th />
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
              </section>

            </div>
            <p className="small muted">
              Totals only: individual contributions are visible to the Treasurer and Admin. For month-by-month giving, pick{' '}
              <em>This month</em> or <em>Last month</em>, or open the Giving tab on the Dashboard.
            </p>
          </>
        )
      )}
    </section>
  );
}
