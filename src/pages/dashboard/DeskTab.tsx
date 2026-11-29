import { Link } from 'react-router-dom';
import { api } from '../../api/client';
import type { TreasurerDesk } from '../../api/types';
import { ErrorBanner, Spinner } from '../../components/Feedback';
import { Panel, StatCard } from '../../components/StatCard';
import { formatDate, formatMoney } from '../../format';
import { useAsync } from '../../hooks/useAsync';

const STATE: Record<TreasurerDesk['batches'][number]['state'], { label: string; badge: string }> = {
  OutOfBalance: { label: 'Out of balance', badge: 'badge-error' },
  ReadyToClose: { label: 'Ready to close', badge: 'badge-active' },
  NotBanked: { label: 'Counted, not banked', badge: 'badge-visitor' }
};

function daysSince(date: string): number {
  const then = new Date(`${date.slice(0, 10)}T00:00:00`).getTime();
  return Math.max(0, Math.floor((Date.now() - then) / 86_400_000));
}

/** What needs the treasurer today: gifts to confirm, batches to close, money to bank. */
export function DeskTab() {
  const { data, error, loading, reload } = useAsync(() => api.get<TreasurerDesk>('/giving/desk'), []);
  if (loading && !data) return <Spinner />;
  if (error) return <ErrorBanner error={error} onRetry={reload} />;
  if (!data) return null;

  const money = (n: number) => formatMoney(n, data.currency);
  const oldestPending = data.oldestPendingSentOn ? daysSince(data.oldestPendingSentOn) : 0;
  const oldestUnbanked = data.oldestNotBankedDate ? daysSince(data.oldestNotBankedDate) : 0;

  return (
    <>
      <div className="stat-cards">
        <StatCard
          icon="giving"
          tone="orange"
          label="Gifts to confirm"
          value={data.pendingClaimCount}
          note={
            data.pendingClaimCount > 0
              ? `${money(data.pendingClaimAmount)} · oldest ${oldestPending} day${oldestPending === 1 ? '' : 's'}`
              : 'Nothing waiting'
          }
        />
        <StatCard
          icon="reports"
          tone="rose"
          label="Not yet banked"
          value={money(data.notBankedAmount)}
          note={
            data.notBankedCount > 0
              ? `${data.notBankedCount} batch${data.notBankedCount === 1 ? '' : 'es'} · oldest ${oldestUnbanked} days`
              : 'All counted money is banked'
          }
        />
        <StatCard icon="calendar" tone="blue" label="Open batches" value={data.openBatchCount} note="Still being counted" />
        <StatCard
          icon="trendUp"
          tone="green"
          label="Banked this month"
          value={money(data.bankedThisMonth)}
          note={`Mobile money confirmed: ${money(data.confirmedMomoThisMonth)}`}
        />
      </div>

      <div className="dash-grid">
        <Panel
          title="Batches that need you"
          action={
            <Link to="/giving" className="btn btn-small">
              All batches
            </Link>
          }
        >
          {data.batches.length === 0 ? (
            <p className="muted">Every batch is counted and banked.</p>
          ) : (
            <ul className="give-list">
              {data.batches.map((b) => (
                <li key={b.id} className="card">
                  <div className="give-row">
                    <Link to={`/giving/batches/${b.id}`}>
                      <strong>{b.description || formatDate(b.date)}</strong>
                    </Link>
                    <strong>{money(b.recordsTotal)}</strong>
                  </div>
                  <div className="give-row">
                    <span className="small muted">{formatDate(b.date)}</span>
                    <span className={`badge ${STATE[b.state].badge}`}>
                      {STATE[b.state].label}
                      {b.state === 'OutOfBalance' ? ` by ${money(Math.abs(b.declaredTotal - b.recordsTotal))}` : ''}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Quick actions">
          <div className="give-chips">
            <Link to="/giving/claims" className="btn btn-primary">
              Confirm gifts{data.pendingClaimCount > 0 ? ` (${data.pendingClaimCount})` : ''}
            </Link>
            <Link to="/giving/batches/new" className="btn">
              New batch
            </Link>
            <Link to="/giving" className="btn">
              Giving
            </Link>
          </div>
        </Panel>
      </div>
    </>
  );
}
