import { formatMoney } from '../format';

interface Priced {
  monthlyPrice: number;
  introPrice: number | null;
  introMonths: number | null;
  currency: string;
}

/** A plan's monthly price. A plan with an intro price shows it first, with what follows once the intro months are over. */
export function PlanPrice({ plan }: { plan: Priced }) {
  const intro = plan.introPrice !== null && plan.introPrice > 0 && plan.introMonths !== null && plan.introMonths > 0;
  return (
    <>
      <strong>{formatMoney(intro ? plan.introPrice! : plan.monthlyPrice, plan.currency)}</strong>
      <span className="muted small"> / month</span>
      {intro && (
        <span className="muted small plan-intro">
          {' '}
          for your first {plan.introMonths} months, then {formatMoney(plan.monthlyPrice, plan.currency)}
        </span>
      )}
    </>
  );
}

/** What the plan allows besides the numbers, as short lines for a plan card. */
export function rolesLine(allowCustomRoles: boolean): string {
  return allowCustomRoles ? 'Admin, Pastor, Treasurer, Secretary, Member, plus your own roles' : 'Admin, Pastor, Treasurer, Secretary and Member roles';
}
