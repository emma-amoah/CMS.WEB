import { useEntitlements } from '../entitlements/EntitlementsContext';
import { formatDate } from '../format';
import { STATUS_LABEL } from '../api/platformTypes';
import { StatusBadge } from '../platform/StatusBadge';
import { PlanComparison } from './PlanComparison';

function usage(used: number | null, max: number | null): string {
  if (used === null) return max === null ? 'No limit' : `Up to ${max}`;
  return max === null ? `${used} (no limit)` : `${used} of ${max}`;
}

/** Settings: the church's plan, its status and how much of it is used. */
export function PlanCard() {
  const { ent } = useEntitlements();
  if (!ent || ent.planCode === 'unlimited') return null;

  const ends = ent.status === 'Trial' ? ent.trialEndsAt : ent.currentPeriodEnd;
  return (
    <section className="card form">
      <h2>Your plan</h2>
      <dl className="plan-facts">
        <div>
          <dt>Plan</dt>
          <dd>{ent.planName}</dd>
        </div>
        <div>
          <dt>Status</dt>
          <dd>
            <StatusBadge status={ent.status} />
          </dd>
        </div>
        <div>
          <dt>{ent.status === 'Trial' ? 'Trial ends' : 'Paid until'}</dt>
          <dd>{ends ? formatDate(ends) : 'No end date'}</dd>
        </div>
        <div>
          <dt>Members</dt>
          <dd>{usage(ent.memberCount, ent.maxMembers)}</dd>
        </div>
        <div>
          <dt>User accounts</dt>
          <dd>{usage(ent.userCount, ent.maxUsers)}</dd>
        </div>
        <div>
          <dt>Text messaging</dt>
          <dd>{ent.allowMessaging ? 'Included' : 'Not included'}</dd>
        </div>
      </dl>
      <p className="muted small">Status: {STATUS_LABEL[ent.status]}. To change your plan or renew, contact Overseer.</p>
      <details className="plan-compare">
        <summary>See all plans</summary>
        <PlanComparison currentCode={ent.planCode} />
      </details>
    </section>
  );
}
