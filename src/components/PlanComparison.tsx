import { api } from '../api/client';
import { useAsync } from '../hooks/useAsync';
import { formatMoney } from '../format';

interface PublicPlan {
  code: string;
  name: string;
  description: string | null;
  monthlyPrice: number;
  currency: string;
  maxMembers: number | null;
  maxUsers: number | null;
  allowMessaging: boolean;
  allowCustomBranding: boolean;
  allowCustomSenderId: boolean;
  monthlySmsLimit: number | null;
}

/** The plans on offer, side by side. Shows nothing until the platform has priced at least one plan. */
export function PlanComparison({ currentCode }: { currentCode?: string }) {
  const plans = useAsync(() => api.get<PublicPlan[]>('/signup/plans'), []);
  if (!plans.data || plans.data.length === 0) return null;

  return (
    <div className="plan-grid">
      {plans.data.map((p) => (
        <article key={p.code} className={`plan-tier${p.code === currentCode ? ' plan-tier-current' : ''}`}>
          <h3>
            {p.name}
            {p.code === currentCode && <span className="badge badge-active plan-tier-badge">Your plan</span>}
          </h3>
          <p className="plan-tier-price">
            <strong>{formatMoney(p.monthlyPrice, p.currency)}</strong>
            <span className="muted small"> / month</span>
          </p>
          {p.description && <p className="muted small">{p.description}</p>}
          <ul>
            <li>{p.maxMembers === null ? 'Unlimited members' : `Up to ${p.maxMembers.toLocaleString()} members`}</li>
            <li>{p.maxUsers === null ? 'Unlimited staff accounts' : `${p.maxUsers} staff accounts`}</li>
            {p.allowMessaging && (
              <li>{p.monthlySmsLimit === null ? 'Texting included' : `${p.monthlySmsLimit.toLocaleString()} texts a month included`}</li>
            )}
            {p.allowCustomBranding && <li>Your own church name and logo</li>}
            {p.allowCustomSenderId && <li>Texts sent under your own name</li>}
          </ul>
        </article>
      ))}
    </div>
  );
}
