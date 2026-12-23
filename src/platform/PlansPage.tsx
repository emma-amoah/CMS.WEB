import { useState, type FormEvent } from 'react';
import { ApiError, api } from '../api/client';
import type { Plan } from '../api/platformTypes';
import { ErrorBanner, Spinner } from '../components/Feedback';
import { Field } from '../components/Field';
import { Modal } from '../components/Modal';
import { useFeedback } from '../feedback/FeedbackProvider';
import { formatMoney, nullIfEmpty } from '../format';
import { useAsync } from '../hooks/useAsync';

export function PlansPage() {
  const { toast, confirm } = useFeedback();
  const plans = useAsync(() => api.get<Plan[]>('/platform/plans'), []);
  const [editing, setEditing] = useState<Plan | 'new' | null>(null);

  if (plans.error && !plans.data) return <ErrorBanner error={plans.error} onRetry={plans.reload} />;
  if (plans.loading && !plans.data) return <Spinner />;

  async function remove(p: Plan) {
    const ok = await confirm({
      title: `Delete the ${p.name} plan?`,
      message: 'It disappears from every list. Churches can no longer choose it.',
      confirmLabel: 'Delete plan',
      tone: 'danger'
    });
    if (!ok) return;
    try {
      await api.del(`/platform/plans/${p.id}`);
      toast.success(`The ${p.name} plan was deleted.`);
    } catch (e) {
      toast.error(e);
    }
    plans.reload();
  }

  return (
    <>
      <header className="page-header">
        <h1>Plans</h1>
        <button type="button" className="btn btn-primary" onClick={() => setEditing('new')}>
          New plan
        </button>
      </header>
      <p className="muted">What each plan costs and includes. A change applies to every church on that plan within seconds. A plan can be deleted only when no church is on it.</p>

      <div className="plan-grid">
        {plans.data!.map((p) => (
          <section key={p.id} className={`dash-card plan-card${p.isActive ? '' : ' plan-off'}`}>
            <div className="panel-head">
              <h2>{p.name}</h2>
              {!p.isActive && <span className="status-badge status-cancelled">Switched off</span>}
            </div>
            <p className="muted small mono">{p.code}</p>
            {p.description && <p>{p.description}</p>}
            <div className="plan-price">
              <strong>{formatMoney(p.monthlyPrice, p.currency)}</strong>
              <span className="muted small"> a month</span>
              {p.introPrice !== null && p.introMonths !== null && (
                <span className="muted small">
                  {' '}
                  (first {p.introMonths} paid months {formatMoney(p.introPrice, p.currency)})
                </span>
              )}
              <br />
              <strong>{formatMoney(p.yearlyPrice, p.currency)}</strong>
              <span className="muted small"> a year</span>
            </div>
            <ul className="plan-includes">
              <li>{p.maxMembers === null ? 'Unlimited members' : `Up to ${p.maxMembers} members`}</li>
              <li>{p.maxUsers === null ? 'Unlimited staff accounts' : `Up to ${p.maxUsers} staff accounts`}</li>
              <li className={p.allowCustomRoles ? '' : 'off'}>Own roles</li>
              <li className={p.allowMessaging ? '' : 'off'}>
                Text messaging{p.allowMessaging && (p.monthlySmsLimit === null ? ' (no monthly limit)' : ` (${p.monthlySmsLimit} a month)`)}
              </li>
              <li className={p.allowCustomSenderId ? '' : 'off'}>Own text-message sender ID</li>
            </ul>
            <div className="plan-foot">
              <span className="muted small">
                {p.churchCount} {p.churchCount === 1 ? 'church' : 'churches'}
              </span>
              <span className="plan-actions">
                {/* sign-up uses the trial plan, so it stays */}
                {p.churchCount === 0 && p.code !== 'trial' && (
                  <button type="button" className="btn btn-small btn-danger-outline" onClick={() => void remove(p)}>
                    Delete
                  </button>
                )}
                <button type="button" className="btn btn-small" onClick={() => setEditing(p)}>
                  Edit
                </button>
              </span>
            </div>
          </section>
        ))}
      </div>

      {editing && (
        <PlanDialog
          key={editing === 'new' ? 'new' : editing.id}
          plan={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onDone={() => {
            setEditing(null);
            plans.reload();
          }}
        />
      )}
    </>
  );
}

function PlanDialog({ plan, onClose, onDone }: { plan: Plan | null; onClose: () => void; onDone: () => void }) {
  const { toast } = useFeedback();
  const [code, setCode] = useState(plan?.code ?? '');
  const [name, setName] = useState(plan?.name ?? '');
  const [description, setDescription] = useState(plan?.description ?? '');
  const [monthly, setMonthly] = useState(String(plan?.monthlyPrice ?? 0));
  const [yearly, setYearly] = useState(String(plan?.yearlyPrice ?? 0));
  const [introPrice, setIntroPrice] = useState(plan?.introPrice?.toString() ?? '');
  const [introMonths, setIntroMonths] = useState(plan?.introMonths?.toString() ?? '');
  const [customRoles, setCustomRoles] = useState(plan?.allowCustomRoles ?? false);
  const [maxMembers, setMaxMembers] = useState(plan?.maxMembers?.toString() ?? '');
  const [maxUsers, setMaxUsers] = useState(plan?.maxUsers?.toString() ?? '');
  const [messaging, setMessaging] = useState(plan?.allowMessaging ?? true);
  const [ownSender, setOwnSender] = useState(plan?.allowCustomSenderId ?? false);
  const [smsLimit, setSmsLimit] = useState(plan?.monthlySmsLimit?.toString() ?? '');
  const [isActive, setIsActive] = useState(plan?.isActive ?? true);
  const [sortOrder, setSortOrder] = useState(String(plan?.sortOrder ?? 0));
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const fieldErrors = error instanceof ApiError ? error.fieldErrors : {};

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const body = {
      code: plan ? undefined : code.trim().toLowerCase(),
      name: name.trim(),
      description: nullIfEmpty(description),
      monthlyPrice: Number(monthly) || 0,
      yearlyPrice: Number(yearly) || 0,
      introPrice: introPrice.trim() === '' ? null : Number(introPrice),
      introMonths: introPrice.trim() === '' || introMonths.trim() === '' ? null : Number(introMonths),
      maxMembers: maxMembers.trim() === '' ? null : Number(maxMembers),
      maxUsers: maxUsers.trim() === '' ? null : Number(maxUsers),
      allowMessaging: messaging,
      // no longer offered in the UI; the API still stores it
      allowCustomBranding: plan?.allowCustomBranding ?? false,
      allowCustomRoles: customRoles,
      allowCustomSenderId: ownSender,
      monthlySmsLimit: smsLimit.trim() === '' ? null : Number(smsLimit),
      isActive,
      sortOrder: Number(sortOrder) || 0
    };
    try {
      if (plan) await api.put(`/platform/plans/${plan.id}`, body);
      else await api.post('/platform/plans', body);
      toast.success(plan ? 'Plan saved.' : 'Plan created.');
      onDone();
    } catch (err) {
      setError(err as Error);
      setBusy(false);
    }
  }

  return (
    <Modal open title={plan ? `Edit ${plan.name}` : 'New plan'} onClose={onClose} wide>
      <form onSubmit={submit} noValidate>
        <ErrorBanner error={error} />
        <div className="form-row">
          <Field label="Name" htmlFor="pl-name" required errors={fieldErrors.name}>
            <input id="pl-name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} autoFocus />
          </Field>
          <Field label="Code" htmlFor="pl-code" required={!plan} errors={fieldErrors.code} hint={plan ? 'Cannot be changed' : 'For example premium'}>
            <input id="pl-code" value={code} disabled={!!plan} maxLength={29} autoCapitalize="none" onChange={(e) => setCode(e.target.value)} />
          </Field>
        </div>
        <Field label="Description" htmlFor="pl-desc" errors={fieldErrors.description}>
          <input id="pl-desc" value={description} maxLength={300} onChange={(e) => setDescription(e.target.value)} />
        </Field>
        <div className="form-row">
          <Field label="Price a month" htmlFor="pl-m" errors={fieldErrors.monthlyPrice}>
            <input id="pl-m" type="number" min="0" step="0.01" value={monthly} onChange={(e) => setMonthly(e.target.value)} />
          </Field>
          <Field label="Price a year" htmlFor="pl-y" errors={fieldErrors.yearlyPrice}>
            <input id="pl-y" type="number" min="0" step="0.01" value={yearly} onChange={(e) => setYearly(e.target.value)} />
          </Field>
        </div>
        <div className="form-row">
          <Field label="Intro price a month" htmlFor="pl-ip" hint="Optional: a lower price for the first paid months" errors={fieldErrors.introPrice}>
            <input id="pl-ip" type="number" min="0" step="0.01" value={introPrice} onChange={(e) => setIntroPrice(e.target.value)} />
          </Field>
          <Field label="Intro lasts (months)" htmlFor="pl-im" hint="Paid months at the intro price" errors={fieldErrors.introMonths}>
            <input id="pl-im" type="number" min={1} max={60} value={introMonths} disabled={introPrice.trim() === ''} onChange={(e) => setIntroMonths(e.target.value)} />
          </Field>
        </div>
        <div className="form-row">
          <Field label="Most members" htmlFor="pl-mm" hint="Empty = no limit" errors={fieldErrors.maxMembers}>
            <input id="pl-mm" type="number" min={1} value={maxMembers} onChange={(e) => setMaxMembers(e.target.value)} />
          </Field>
          <Field label="Most staff accounts" htmlFor="pl-mu" hint="Empty = no limit. Plain member accounts are free." errors={fieldErrors.maxUsers}>
            <input id="pl-mu" type="number" min={1} value={maxUsers} onChange={(e) => setMaxUsers(e.target.value)} />
          </Field>
        </div>
        <div className="form-row">
          <Field label="Text messages a month" htmlFor="pl-sms" hint="Empty = no limit. A long message counts as several." errors={fieldErrors.monthlySmsLimit}>
            <input id="pl-sms" type="number" min={1} value={smsLimit} disabled={!messaging} onChange={(e) => setSmsLimit(e.target.value)} />
          </Field>
        </div>
        <div className="check-group">
          <label className="check">
            <input type="checkbox" checked={messaging} onChange={(e) => setMessaging(e.target.checked)} /> Text messaging
          </label>
          <label className="check">
            <input type="checkbox" checked={ownSender} disabled={!messaging} onChange={(e) => setOwnSender(e.target.checked)} /> Own text-message sender ID
          </label>
          <label className="check">
            <input type="checkbox" checked={customRoles} onChange={(e) => setCustomRoles(e.target.checked)} /> Church can make its own roles
          </label>
          <label className="check">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} /> Available for new churches
          </label>
        </div>
        <Field label="Order on screen" htmlFor="pl-so" errors={fieldErrors.sortOrder}>
          <input id="pl-so" type="number" min={0} value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} />
        </Field>
        <div className="form-actions dialog-actions">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy || !name.trim() || (!plan && !code.trim())}>
            {busy ? 'Saving...' : 'Save plan'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
