import { useState } from 'react';
import { api } from '../api/client';
import { useAsync } from '../hooks/useAsync';
import { PlanPrice, rolesLine } from './PlanPrice';
import { CHURCH_SIZES, suggestPlan } from './suggestPlan';

interface PublicPlan {
  code: string;
  name: string;
  description: string | null;
  monthlyPrice: number;
  introPrice: number | null;
  introMonths: number | null;
  currency: string;
  maxMembers: number | null;
  maxUsers: number | null;
  allowMessaging: boolean;
  allowCustomBranding: boolean;
  allowCustomRoles: boolean;
  allowCustomSenderId: boolean;
  monthlySmsLimit: number | null;
}

/**
 * The plans on offer, side by side. Shows nothing until the platform has priced at least one plan.
 * With `help`, a church that has not signed up yet says how big it is and gets a plan suggested.
 */
export function PlanComparison({ currentCode, help = false }: { currentCode?: string; help?: boolean }) {
  const plans = useAsync(() => api.get<PublicPlan[]>('/signup/plans'), []);
  const [size, setSize] = useState('');
  if (!plans.data || plans.data.length === 0) return null;
  const suggested = size === '' ? undefined : suggestPlan(plans.data, Number(size))?.code;

  return (
    <>
      {help && (
        <div className="field plan-help">
          <label htmlFor="plan-size">How big is your church?</label>
          <select id="plan-size" value={size} onChange={(e) => setSize(e.target.value)}>
            <option value="">Choose, and we will suggest a plan</option>
            {CHURCH_SIZES.map((s) => (
              <option key={s.members} value={s.members}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
      )}
    <div className="plan-tiers">
      {plans.data.map((p) => (
        <article key={p.code} className={`plan-tier${p.code === currentCode ? ' plan-tier-current' : ''}${p.code === suggested ? ' plan-tier-suggested' : ''}`}>
          <h3>
            {p.name}
            {p.code === currentCode && <span className="badge badge-active plan-tier-badge">Your plan</span>}
            {p.code === suggested && <span className="badge badge-pending plan-tier-badge">Suggested for you</span>}
          </h3>
          <p className="plan-tier-price">
            <PlanPrice plan={p} />
          </p>
          {p.description && <p className="muted small">{p.description}</p>}
          <ul>
            <li>{p.maxMembers === null ? 'Unlimited members' : `Up to ${p.maxMembers.toLocaleString()} members`}</li>
            <li>{p.maxUsers === null ? 'Unlimited staff accounts' : `${p.maxUsers} staff accounts`}</li>
            <li>{rolesLine(p.allowCustomRoles)}</li>
            {p.allowMessaging && (
              <li>{p.monthlySmsLimit === null ? 'Texting included' : `${p.monthlySmsLimit.toLocaleString()} texts a month included`}</li>
            )}
            {p.allowCustomBranding && <li>Your own church name and logo</li>}
            {p.allowCustomSenderId && <li>Texts sent under your own name</li>}
          </ul>
        </article>
      ))}
    </div>
    </>
  );
}
