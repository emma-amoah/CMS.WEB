import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { OfferedPlan, PlanOverview } from '../api/platformTypes';
import { useEntitlements } from '../entitlements/EntitlementsContext';
import { useFeedback } from '../feedback/FeedbackProvider';
import { formatDate } from '../format';
import { useAsync } from '../hooks/useAsync';
import { StatusBadge } from '../platform/StatusBadge';
import { PlanPrice, rolesLine } from './PlanPrice';
import { suggestPlan } from './suggestPlan';
import { ErrorBanner, Spinner } from './Feedback';

/** Settings, Plans: what the church has used, the plans on offer, and asking to move to another one. */
export function PlanCard() {
  const { reload: reloadLimits } = useEntitlements();
  const { toast, confirm } = useFeedback();
  const overview = useAsync(() => api.get<PlanOverview>('/plan'), []);
  // the answer to asking or cancelling is the new picture, shown without loading again
  const [changed, setChanged] = useState<PlanOverview | null>(null);
  const [busy, setBusy] = useState(false);

  // The plan may have been changed since this person signed in: read the limits again for the rest of the app
  useEffect(() => reloadLimits(), [reloadLimits]);

  const data = changed ?? overview.data;
  if (!data) return overview.error ? <ErrorBanner error={overview.error} onRetry={overview.reload} /> : <Spinner />;
  const { usage, pending } = data;
  const trial = data.status === 'Trial';
  const ends = trial ? data.trialEndsAt : data.currentPeriodEnd;
  // Room to grow by a quarter, so a church near its limit is pointed at the next plan
  const suggested = suggestPlan(data.plans, usage.members, usage.users, 1.25)?.code;

  async function send(action: () => Promise<PlanOverview>, success: string) {
    setBusy(true);
    try {
      setChanged(await action());
      toast.success(success);
    } catch (e) {
      toast.error(e);
      // someone else may have answered or changed the request meanwhile: show how it stands now
      setChanged(null);
      overview.reload();
    }
    setBusy(false);
  }

  async function choose(plan: OfferedPlan) {
    const over: string[] = [];
    if (plan.maxMembers !== null && usage.members > plan.maxMembers)
      over.push(`You have ${usage.members} members and ${plan.name} allows ${plan.maxMembers}.`);
    if (plan.maxUsers !== null && usage.users > plan.maxUsers)
      over.push(`You have ${usage.users} staff accounts and ${plan.name} allows ${plan.maxUsers}.`);
    const ok = await confirm({
      title: `Ask to move to ${plan.name}?`,
      message: [
        ...over,
        over.length > 0 ? 'Nothing is deleted, but you will not be able to add more.' : '',
        pending ? `This replaces your request for ${pending.planName}.` : '',
        'Your plan stays as it is until Overseer approves. You will get a notification with the answer.'
      ]
        .filter(Boolean)
        .join(' '),
      confirmLabel: 'Send request'
    });
    if (ok) await send(() => api.post<PlanOverview>('/plan/request', { planCode: plan.code }), `Your request for ${plan.name} was sent.`);
  }

  async function cancel() {
    const ok = await confirm({
      title: 'Cancel your request?',
      message: `You stay on ${data!.currentPlanName}.`,
      confirmLabel: 'Cancel request'
    });
    if (ok) await send(() => api.del<PlanOverview>('/plan/request'), 'Your request was cancelled.');
  }

  return (
    <>
      <section className="card plan-usage">
        <div className="plan-head">
          <h2>Used on your plan</h2>
          <StatusBadge status={data.status} />
        </div>
        <p className="muted small">
          {data.currentPlanName}
          {ends && ` · ${trial ? 'trial ends' : 'paid until'} ${formatDate(ends)}`}
        </p>
        <Meter label="Members" used={usage.members} max={usage.maxMembers} />
        <Meter label="Staff accounts" used={usage.users} max={usage.maxUsers} />
        {usage.allowMessaging ? (
          <>
            <Meter label="Texts this month" used={usage.textsThisMonth} max={usage.maxTextsPerMonth} />
            <div className="meter-row muted small">
              <span>Prepaid text credit</span>
              <span>{usage.textCredit.toLocaleString()} texts</span>
            </div>
          </>
        ) : (
          <div className="meter-row">
            <span>Text messaging</span>
            <span className="muted small">Not included</span>
          </div>
        )}
      </section>

      {data.plans.length > 0 && (
        <>
          <div className="plan-choices">
            {data.plans.map((p) => {
              const current = p.code === data.currentPlanCode;
              const requested = pending?.planCode === p.code;
              return (
                <article key={p.code} className={`card plan-choice${current ? ' plan-choice-current' : ''}`}>
                  <div className="plan-head">
                    <h2>{p.name}</h2>
                    {current && <span className="badge badge-active">Your plan</span>}
                    {requested && <span className="badge badge-pending">Requested</span>}
                    {!current && !requested && p.code === suggested && <span className="badge badge-pending">Suggested for you</span>}
                  </div>
                  <p className="plan-choice-price">
                    <PlanPrice plan={p} />
                  </p>
                  {p.description && <p className="muted small">{p.description}</p>}
                  <ul>
                    <li>{p.maxMembers === null ? 'Unlimited members' : `Up to ${p.maxMembers.toLocaleString()} members`}</li>
                    <li>{p.maxUsers === null ? 'Unlimited staff accounts' : `${p.maxUsers} staff accounts`}</li>
                    <li>{rolesLine(p.allowCustomRoles)}</li>
                    {p.allowMessaging && (
                      <li>{p.monthlySmsLimit === null ? 'Texting included' : `${p.monthlySmsLimit.toLocaleString()} texts a month`}</li>
                    )}
                    {p.allowCustomBranding && <li>Your own church name and logo</li>}
                    {p.allowCustomSenderId && <li>Texts under your own sender name</li>}
                  </ul>
                  <div className="plan-choice-foot">
                    {current ? (
                      <button type="button" className="btn" disabled>
                        Current plan
                      </button>
                    ) : requested ? (
                      <>
                        <button type="button" className="btn btn-pending" disabled>
                          Pending approval
                        </button>
                        <button type="button" className="link-button" disabled={busy} onClick={() => void cancel()}>
                          Cancel request
                        </button>
                      </>
                    ) : (
                      <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void choose(p)}>
                        Choose {p.name}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
          <p className="muted small">Overseer reviews each request. Payment is arranged with Overseer.</p>
        </>
      )}
    </>
  );
}

/** One limit: orange from 90% used, red when there is no room left. */
function Meter({ label, used, max }: { label: string; used: number; max: number | null }) {
  const share = max === null ? 0 : max === 0 ? 1 : used / max;
  const level = max === null ? '' : share >= 1 ? ' meter-full' : share >= 0.9 ? ' meter-near' : '';
  return (
    <div className={`meter${level}`}>
      <div className="meter-row">
        <span>{label}</span>
        <span className="meter-count small">
          {max === null ? `${used.toLocaleString()} (no limit)` : `${used.toLocaleString()} of ${max.toLocaleString()}`}
        </span>
      </div>
      {max !== null && (
        <div className="meter-track" aria-hidden="true">
          <div className="meter-fill" style={{ width: `${Math.min(100, share * 100)}%` }} />
        </div>
      )}
    </div>
  );
}
