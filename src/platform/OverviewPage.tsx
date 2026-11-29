import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { STATUS_LABEL, type EffectiveStatus, type PlatformSummary } from '../api/platformTypes';
import { Donut } from '../components/charts';
import { ErrorBanner, Spinner } from '../components/Feedback';
import { Panel, StatCard } from '../components/StatCard';
import { formatDate, formatMoney } from '../format';
import { useAsync } from '../hooks/useAsync';
import { SmsUsagePanel } from './SmsUsagePanel';
import { StatusBadge } from './StatusBadge';

const COLOUR: Record<string, string> = {
  Active: 'var(--c-green)',
  Trial: 'var(--c-blue)',
  PastDue: 'var(--c-orange)',
  Expired: 'var(--c-rose)',
  Suspended: 'var(--c-purple)',
  Cancelled: 'var(--muted)'
};

export function OverviewPage() {
  const { data, error, loading, reload } = useAsync(() => api.get<PlatformSummary>('/platform/summary'), []);

  if (error && !data) return <ErrorBanner error={error} onRetry={reload} />;
  if (loading && !data) return <Spinner />;
  const s = data!;

  const count = (k: string) => s.byStatus[k] ?? 0;
  const attention = count('PastDue') + count('Expired') + count('Suspended');
  const slices = Object.entries(s.byStatus).map(([k, v]) => ({
    label: STATUS_LABEL[k as EffectiveStatus] ?? k,
    value: v,
    color: COLOUR[k]
  }));

  return (
    <>
      <header className="page-header">
        <h1>Overview</h1>
        <Link to="/platform/churches/new" className="btn btn-primary">
          Add church
        </Link>
      </header>

      <div className="stat-cards">
        <StatCard icon="ministries" tone="teal" label="Churches" value={s.totalChurches} note="All registered churches" />
        <StatCard icon="giving" tone="green" label="Monthly recurring" value={formatMoney(s.monthlyRecurring, s.currency)} note="Active and past-due churches" />
        <StatCard icon="members" tone="blue" label="Paying or active" value={count('Active') + count('PastDue')} note={`${count('Trial')} on trial`} />
        <StatCard icon="reports" tone={attention > 0 ? 'orange' : 'purple'} label="Needs attention" value={attention} note="Past due, expired or suspended" />
      </div>

      <div className="dash-grid two">
        <Panel title="Churches by status">
          {slices.length === 0 ? (
            <p className="muted">No churches yet.</p>
          ) : (
            <Donut slices={slices} centerValue={String(s.totalChurches)} centerLabel="churches" label="Churches by status" />
          )}
        </Panel>

        <Panel title="Recent payments">
          {s.recentPayments.length === 0 ? (
            <p className="muted">No payments recorded yet.</p>
          ) : (
            <ul className="plain-list">
              {s.recentPayments.map((p, i) => (
                <li key={i}>
                  <span>{p.churchName}</span>
                  <span className="muted small">{formatDate(p.paidAt)}</span>
                  <strong>{formatMoney(p.amount, p.currency)}</strong>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel title="Ending in the next 14 days or already due" className="dash-card-gap">
        {s.endingSoon.length === 0 ? (
          <p className="muted">Nothing is due soon.</p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Church</th>
                  <th>Plan</th>
                  <th>Status</th>
                  <th>Ends</th>
                </tr>
              </thead>
              <tbody>
                {s.endingSoon.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <Link to={`/platform/churches/${c.id}`}>{c.name}</Link>
                    </td>
                    <td>
                      {c.planName} <span className="muted small">({c.billingCycle.toLowerCase()})</span>
                    </td>
                    <td>
                      <StatusBadge status={c.effectiveStatus} />
                    </td>
                    <td>{formatDate(c.effectiveStatus === 'Trial' ? c.trialEndsAt : c.currentPeriodEnd)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <SmsUsagePanel />
    </>
  );
}
