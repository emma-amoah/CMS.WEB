import { useState } from 'react';
import { api } from '../../api/client';
import type { Dashboard, GivingSummary, Trends } from '../../api/types';
import { BarList, Donut, LineChart, PALETTE } from '../../components/charts';
import { ErrorBanner, Spinner } from '../../components/Feedback';
import { useAsync } from '../../hooks/useAsync';
import { formatMoney, isoDate } from '../../format';
import { Panel, PeriodToggle, StatCard, type Delta } from '../../components/StatCard';
import { compactMoney, lastMonths, pctChange, signed } from './dashboardUtils';

const SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function GivingTab({ data }: { data: Dashboard }) {
  const [period, setPeriod] = useState<6 | 12>(6);
  const money = (n: number) => formatMoney(n, data.currency);

  const thisMonth = useAsync(() => {
    const m = lastMonths(1)[0];
    return api.get<GivingSummary>('/reports/giving-summary', { from: m.from, to: isoDate(new Date()) });
  }, []);

  // One request for every month (the API sums gifts per month), instead of one report call per month
  const trend = useAsync(async () => {
    const result = await api.get<Trends>('/reports/trends', { months: period });
    return result.points.map((p, i) => {
      const [y, m] = p.month.split('-').map(Number);
      const label = i === 0 || m === 1 ? `${SHORT[m - 1]} ${String(y).slice(2)}` : SHORT[m - 1];
      return { label, total: p.giving, contributions: p.contributions };
    });
  }, [period]);

  const types = thisMonth.data ? [...thisMonth.data.types].filter((t) => t.totalAmount > 0).sort((a, b) => b.totalAmount - a.totalAmount) : [];
  const contributions = types.reduce((s, t) => s + t.recordCount, 0);
  const pct = pctChange(data.givingThisMonth, data.givingLastMonth);
  const delta: Delta | null =
    pct === null ? null : { text: `${signed(pct, 1)}% on last month`, dir: pct > 0 ? 'up' : pct < 0 ? 'down' : 'flat' };
  const spark = trend.data?.map((t) => t.total);

  return (
    <>
      <div className="stat-cards">
        <StatCard
          icon="giving"
          tone="teal"
          label="Giving this month"
          value={money(data.givingThisMonth)}
          delta={delta}
          note={`Last month: ${money(data.givingLastMonth)}`}
          spark={spark}
        />
        <StatCard icon="calendar" tone="blue" label="Last month" value={money(data.givingLastMonth)} note="Full month total" />
        <StatCard icon="reports" tone="purple" label="Contributions" value={contributions} note="Recorded this month" />
        <StatCard
          icon="trendUp"
          tone="orange"
          label="Average contribution"
          value={contributions > 0 ? money(data.givingThisMonth / contributions) : money(0)}
          note="This month"
        />
      </div>

      <div className="dash-grid wide">
        <Panel title="Giving by month" action={<PeriodToggle value={period} onChange={setPeriod} />}>
          {trend.loading && !trend.data ? (
            <Spinner />
          ) : trend.error ? (
            <ErrorBanner error={trend.error} onRetry={trend.reload} />
          ) : trend.data && trend.data.every((t) => t.total === 0) ? (
            <p className="muted">No contributions recorded in this period yet.</p>
          ) : (
            trend.data && (
              <LineChart
                label={`Giving per month over the last ${period} months`}
                labels={trend.data.map((t) => t.label)}
                series={[{ name: 'Giving', color: PALETTE[0], values: trend.data.map((t) => t.total) }]}
                format={compactMoney}
              />
            )
          )}
        </Panel>
        <Panel title="This month by type">
          {thisMonth.loading && !thisMonth.data ? (
            <Spinner />
          ) : thisMonth.error ? (
            <ErrorBanner error={thisMonth.error} onRetry={thisMonth.reload} />
          ) : types.length === 0 ? (
            <p className="muted">No contributions recorded this month yet.</p>
          ) : (
            <Donut
              label="Giving this month by type"
              centerValue={compactMoney(data.givingThisMonth)}
              centerLabel={data.currency}
              slices={types.map((t) => ({ label: t.givingType, value: t.totalAmount, display: money(t.totalAmount) }))}
            />
          )}
        </Panel>
      </div>

      {types.length > 0 && (
        <Panel title="Giving types, this month">
          <BarList
            color="var(--c-teal)"
            items={types.map((t) => ({ label: t.givingType, value: t.totalAmount, display: money(t.totalAmount), note: `(${t.recordCount})` }))}
          />
          <p className="small muted panel-note">Figure in brackets: contributions recorded.</p>
        </Panel>
      )}
    </>
  );
}
