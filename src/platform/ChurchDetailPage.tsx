import { ChurchLocationFields, locationPayload, type ChurchLocation } from '../components/ChurchLocationFields';
import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ApiError, api } from '../api/client';
import { METHOD_LABEL, PAYMENT_METHODS, type ChurchDetail, type Plan } from '../api/platformTypes';
import { ErrorBanner, Spinner } from '../components/Feedback';
import { Field } from '../components/Field';
import { Modal } from '../components/Modal';
import { useFeedback } from '../feedback/FeedbackProvider';
import { formatDate, formatMoney, isoDate, nullIfEmpty } from '../format';
import { useAsync } from '../hooks/useAsync';
import { ActivitySummaryPanel } from './ActivitySummaryPanel';
import { StatusBadge } from './StatusBadge';

type Dialog = 'plan' | 'payment' | 'edit' | 'sms' | 'credit' | null;

export function ChurchDetailPage() {
  const { id } = useParams();
  const { toast, confirm, askReason } = useFeedback();
  const church = useAsync(() => api.get<ChurchDetail>(`/platform/churches/${id}`), [id]);
  const plans = useAsync(() => api.get<Plan[]>('/platform/plans'), []);
  const [dialog, setDialog] = useState<Dialog>(null);

  if (church.error && !church.data) return <ErrorBanner error={church.error} onRetry={church.reload} />;
  if (church.loading && !church.data) return <Spinner />;
  const c = church.data!;
  const plan = (plans.data ?? []).find((p) => p.id === c.planId);
  const price = plan ? (c.billingCycle === 'Yearly' ? plan.yearlyPrice : c.nextMonthlyPrice) : null;

  async function act(action: () => Promise<unknown>, success: string) {
    try {
      await action();
      toast.success(success);
      church.reload();
    } catch (e) {
      toast.error(e as Error);
    }
  }

  async function suspend() {
    const reason = await askReason({
      title: `Suspend ${c.name}?`,
      message: 'The church becomes read-only straight away: people can look but not add or change anything.',
      confirmLabel: 'Suspend'
    });
    if (reason) void act(() => api.post(`/platform/churches/${c.id}/suspend`, { reason }), `${c.name} was suspended.`);
  }

  async function cancel() {
    const reason = await askReason({
      title: `Cancel ${c.name}'s subscription?`,
      message: 'The church becomes read-only. Its data is kept, and you can reactivate it later.',
      confirmLabel: 'Cancel subscription'
    });
    if (reason) void act(() => api.post(`/platform/churches/${c.id}/cancel`, { reason }), `${c.name}'s subscription was cancelled.`);
  }

  async function reactivate() {
    const ok = await confirm({
      title: `Reactivate ${c.name}?`,
      message: 'Full access returns, unless the paid period has run out. Then record a payment to renew it.',
      confirmLabel: 'Reactivate'
    });
    if (ok) void act(() => api.post(`/platform/churches/${c.id}/reactivate`), `${c.name} was reactivated.`);
  }

  const inactive = c.status === 'Suspended' || c.status === 'Cancelled';

  return (
    <>
      <header className="page-header">
        <div>
          <Link to="/platform/churches" className="small">
            ← Churches
          </Link>
          <h1>
            {c.name} <StatusBadge status={c.effectiveStatus} />
          </h1>
          <p className="muted small mono">{c.code}</p>
        </div>
        <button type="button" className="btn" onClick={() => setDialog('edit')}>
          Edit details
        </button>
      </header>

      {c.isDefault && (
        <div className="banner banner-info">This is the church whose data is in this database today. Other churches get their own data in the multi-church stage.</div>
      )}
      {inactive && c.suspendedReason && (
        <div className="banner banner-warning">
          <strong>{c.status === 'Suspended' ? 'Suspended' : 'Cancelled'}:</strong> {c.suspendedReason}
        </div>
      )}

      <div className="dash-grid two">
        <section className="dash-card panel">
          <div className="panel-head">
            <h2>Subscription</h2>
          </div>
          <dl className="plan-facts">
            <div>
              <dt>Plan</dt>
              <dd>{c.planName}</dd>
            </div>
            <div>
              <dt>Billing</dt>
              <dd>
                {c.billingCycle}
                {price !== null && plan && (
                  <span className="muted small">
                    {' '}
                    · {formatMoney(price, plan.currency)} due next{c.introMonthsLeft > 0 ? ` (intro price, ${c.introMonthsLeft} paid ${c.introMonthsLeft === 1 ? 'month' : 'months'} left)` : ''}
                  </span>
                )}
              </dd>
            </div>
            <div>
              <dt>{c.effectiveStatus === 'Trial' ? 'Trial ends' : 'Paid until'}</dt>
              <dd>{c.effectiveStatus === 'Trial' ? formatDate(c.trialEndsAt) : c.currentPeriodEnd ? formatDate(c.currentPeriodEnd) : 'No end date'}</dd>
            </div>
          </dl>
          <div className="form-actions start">
            <button type="button" className="btn btn-primary" onClick={() => setDialog('payment')} disabled={c.status === 'Suspended'} title={c.status === 'Suspended' ? 'Reactivate first' : undefined}>
              Record payment
            </button>
            <button type="button" className="btn" onClick={() => setDialog('plan')}>
              Change plan
            </button>
            {inactive ? (
              <button type="button" className="btn" onClick={reactivate}>
                Reactivate
              </button>
            ) : (
              <>
                <button type="button" className="btn btn-danger-outline" onClick={suspend}>
                  Suspend
                </button>
                <button type="button" className="btn btn-danger-outline" onClick={cancel}>
                  Cancel subscription
                </button>
              </>
            )}
          </div>
        </section>

        <section className="dash-card panel">
          <div className="panel-head">
            <h2>Church</h2>
          </div>
          <dl className="plan-facts">
            <div>
              <dt>Type</dt>
              <dd>{c.structure === 'Branch' ? `Branch of ${c.parentDenomination}` : c.structure === 'Independent' ? 'Independent or headquarters' : '—'}</dd>
            </div>
            <div>
              <dt>Founded</dt>
              <dd>{c.foundedOn ? formatDate(c.foundedOn) : '—'}</dd>
            </div>
            <div>
              <dt>Location</dt>
              <dd>{[c.area, c.town, c.region].filter(Boolean).join(', ') || '—'}</dd>
            </div>
            <div>
              <dt>Joined Overseer</dt>
              <dd>{formatDate(c.createdAt)}</dd>
            </div>
            <div>
              <dt>Member ID initials</dt>
              <dd>{c.memberIdPrefix ?? '—'}</dd>
            </div>
          </dl>
        </section>

        <section className="dash-card panel">
          <div className="panel-head">
            <h2>Contact</h2>
          </div>
          <dl className="plan-facts">
            <div>
              <dt>Person</dt>
              <dd>{c.contactName ?? '—'}</dd>
            </div>
            <div>
              <dt>Role</dt>
              <dd>{c.contactRole ?? '—'}</dd>
            </div>
            <div>
              <dt>Authority confirmed</dt>
              <dd>{c.authorityConfirmedAt ? formatDate(c.authorityConfirmedAt) : '—'}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>{c.contactEmail ?? '—'}</dd>
            </div>
            <div>
              <dt>Phone</dt>
              <dd>{c.contactPhone ?? '—'}</dd>
            </div>
            {c.notes && (
              <div>
                <dt>Notes</dt>
                <dd>{c.notes}</dd>
              </div>
            )}
          </dl>
        </section>

        <section className="dash-card panel">
          <div className="panel-head">
            <h2>Text messages</h2>
          </div>
          <dl className="plan-facts">
            <div>
              <dt>Sends as</dt>
              <dd>
                {c.smsSenderId && c.smsSenderApproved && c.planAllowsCustomSenderId ? (
                  <strong>{c.smsSenderId}</strong>
                ) : (
                  <>
                    Default sender
                    {c.smsSenderId && (
                      <span className="muted small">
                        {' '}
                        ({c.smsSenderId} is {c.planAllowsCustomSenderId ? 'waiting for approval' : 'not included in this plan'})
                      </span>
                    )}
                  </>
                )}
              </dd>
            </div>
            <div>
              <dt>Used this month</dt>
              <dd>
                {c.smsUsedThisMonth}
                {c.planMonthlySmsLimit === null ? ' (no limit)' : ` of ${c.planMonthlySmsLimit}`}
              </dd>
            </div>
            <div>
              <dt>Prepaid credit</dt>
              <dd>{c.smsCredits}</dd>
            </div>
          </dl>
          <div className="plan-foot">
            <button type="button" className="btn btn-small" onClick={() => setDialog('credit')}>
              Add text credit
            </button>
            <button type="button" className="btn btn-small" onClick={() => setDialog('sms')}>
              {c.smsSenderId ? 'Change sender ID' : 'Set sender ID'}
            </button>
          </div>
        </section>
      </div>

      <ActivitySummaryPanel tenantId={c.id} linkToLog />

      <section className="dash-card panel dash-card-gap">
        <div className="panel-head">
          <h2>Payments</h2>
        </div>
        {c.payments.length === 0 ? (
          <p className="muted">No payments recorded yet.</p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Paid</th>
                  <th>Amount</th>
                  <th>Method</th>
                  <th>Reference</th>
                  <th>Covers</th>
                </tr>
              </thead>
              <tbody>
                {c.payments.map((p) => (
                  <tr key={p.id}>
                    <td>{formatDate(p.paidAt)}</td>
                    <td>{formatMoney(p.amount, p.currency)}</td>
                    <td>{METHOD_LABEL[p.method] ?? p.method}</td>
                    <td>{p.reference ?? ''}</td>
                    <td>
                      {formatDate(p.periodStart)} to {formatDate(p.periodEnd)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <PaymentDialog open={dialog === 'payment'} church={c} plan={plan} onClose={() => setDialog(null)} onDone={() => { setDialog(null); church.reload(); }} />
      <PlanDialog open={dialog === 'plan'} church={c} plans={plans.data ?? []} onClose={() => setDialog(null)} onDone={() => { setDialog(null); church.reload(); }} />
      <SmsCreditDialog open={dialog === 'credit'} church={c} onClose={() => setDialog(null)} onDone={() => { setDialog(null); church.reload(); }} />
      <SmsSenderDialog open={dialog === 'sms'} church={c} onClose={() => setDialog(null)} onDone={() => { setDialog(null); church.reload(); }} />
      <EditDialog open={dialog === 'edit'} church={c} onClose={() => setDialog(null)} onDone={() => { setDialog(null); church.reload(); }} />
    </>
  );
}

function PaymentDialog({ open, church, plan, onClose, onDone }: { open: boolean; church: ChurchDetail; plan?: Plan; onClose: () => void; onDone: () => void }) {
  const { toast } = useFeedback();
  // Monthly churches: what is due now, which is the intro price while it lasts
  const suggested = plan ? (church.billingCycle === 'Yearly' ? plan.yearlyPrice : church.nextMonthlyPrice) : 0;
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('MobileMoney');
  const [reference, setReference] = useState('');
  const [paidAt, setPaidAt] = useState(isoDate(new Date()));
  const [periods, setPeriods] = useState(1);
  const [note, setNote] = useState('');
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const fieldErrors = error instanceof ApiError ? error.fieldErrors : {};
  const unit = church.billingCycle === 'Yearly' ? 'year' : 'month';
  const shown = amount === '' && suggested > 0 ? String(suggested * periods) : amount;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await api.post(`/platform/churches/${church.id}/payments`, {
        amount: Number(shown),
        method,
        reference: nullIfEmpty(reference),
        paidAt: `${paidAt}T12:00:00Z`,
        periods,
        note: nullIfEmpty(note)
      });
      toast.success('Payment recorded.');
      setAmount('');
      setReference('');
      setNote('');
      onDone();
    } catch (err) {
      setError(err as Error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} title="Record payment" onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <p className="muted small">Adds {periods} {unit}{periods === 1 ? '' : 's'} to {church.name}'s paid period.</p>
        <ErrorBanner error={error} />
        <div className="form-row">
          <Field label="Amount" htmlFor="pay-amount" required errors={fieldErrors.amount}>
            <input id="pay-amount" type="number" min="0" step="0.01" value={shown} onChange={(e) => setAmount(e.target.value)} autoFocus />
          </Field>
          <Field label={`${unit === 'year' ? 'Years' : 'Months'} covered`} htmlFor="pay-periods" errors={fieldErrors.periods}>
            <input id="pay-periods" type="number" min={1} max={24} value={periods} onChange={(e) => { setPeriods(Number(e.target.value)); setAmount(''); }} />
          </Field>
        </div>
        <div className="form-row">
          <Field label="Method" htmlFor="pay-method">
            <select id="pay-method" value={method} onChange={(e) => setMethod(e.target.value)}>
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {METHOD_LABEL[m]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Date paid" htmlFor="pay-date">
            <input id="pay-date" type="date" value={paidAt} max={isoDate(new Date())} onChange={(e) => setPaidAt(e.target.value)} />
          </Field>
        </div>
        <Field label="Reference" htmlFor="pay-ref" hint="Transaction id or receipt number" errors={fieldErrors.reference}>
          <input id="pay-ref" value={reference} maxLength={100} onChange={(e) => setReference(e.target.value)} />
        </Field>
        <Field label="Note" htmlFor="pay-note" errors={fieldErrors.note}>
          <input id="pay-note" value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <div className="form-actions dialog-actions">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy || !(Number(shown) > 0)}>
            {busy ? 'Saving...' : 'Record payment'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function PlanDialog({ open, church, plans, onClose, onDone }: { open: boolean; church: ChurchDetail; plans: Plan[]; onClose: () => void; onDone: () => void }) {
  const { toast } = useFeedback();
  const [planId, setPlanId] = useState(church.planId);
  const [cycle, setCycle] = useState<string>(church.billingCycle);
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const choices = plans.filter((p) => p.isActive || p.id === church.planId);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await api.post(`/platform/churches/${church.id}/plan`, { planId, billingCycle: cycle });
      toast.success('Plan changed.');
      onDone();
    } catch (err) {
      setError(err as Error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} title="Change plan" onClose={onClose}>
      <form onSubmit={submit}>
        <p className="muted small">The change applies straight away. The paid-until date stays as it is.</p>
        <ErrorBanner error={error} />
        <div className="form-row">
          <Field label="Plan" htmlFor="chg-plan">
            <select id="chg-plan" value={planId} onChange={(e) => setPlanId(e.target.value)}>
              {choices.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Billing" htmlFor="chg-cycle">
            <select id="chg-cycle" value={cycle} onChange={(e) => setCycle(e.target.value)}>
              <option>Monthly</option>
              <option>Yearly</option>
            </select>
          </Field>
        </div>
        <div className="form-actions dialog-actions">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy || (planId === church.planId && cycle === church.billingCycle)}>
            {busy ? 'Saving...' : 'Change plan'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function SmsCreditDialog({ open, church, onClose, onDone }: { open: boolean; church: ChurchDetail; onClose: () => void; onDone: () => void }) {
  const { toast } = useFeedback();
  const [mode, setMode] = useState<'add' | 'remove'>('add');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const fieldErrors = error instanceof ApiError ? error.fieldErrors : {};

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const n = Number(amount.trim());
    if (!Number.isInteger(n) || n < 1 || n > 1_000_000) {
      setError(new Error('Enter a whole number from 1 to 1,000,000.'));
      return;
    }
    setBusy(true);
    try {
      await api.post(`/platform/churches/${church.id}/sms-credit`, { amount: mode === 'add' ? n : -n, note: nullIfEmpty(note) });
      toast.success(mode === 'add' ? 'Text credit added.' : 'Text credit taken away.');
      onDone();
    } catch (err) {
      setError(err as Error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} title="Text credit" onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <p className="muted small">
          {church.name} has <strong>{church.smsCredits}</strong> prepaid credits. Each credit is one text message part. The plan&apos;s monthly texts are used first;
          credit only covers what goes beyond them.
        </p>
        <ErrorBanner error={error} />
        <div className="check-group" style={{ marginBottom: '1rem' }}>
          <label className="check">
            <input type="radio" name="credit-mode" checked={mode === 'add'} onChange={() => setMode('add')} /> Add credit
          </label>
          <label className="check">
            <input type="radio" name="credit-mode" checked={mode === 'remove'} onChange={() => setMode('remove')} /> Take credit away
          </label>
        </div>
        <Field label="Credits" htmlFor="credit-amount" errors={fieldErrors.amount}>
          <input id="credit-amount" type="number" inputMode="numeric" min={1} max={1000000} step={1} value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
        </Field>
        <Field label="Note (optional)" htmlFor="credit-note" hint="Shown to the church in its credit history" errors={fieldErrors.note}>
          <input id="credit-note" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <div className="form-actions dialog-actions">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving...' : mode === 'add' ? 'Add credit' : 'Take away'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function SmsSenderDialog({ open, church, onClose, onDone }: { open: boolean; church: ChurchDetail; onClose: () => void; onDone: () => void }) {
  const { toast } = useFeedback();
  const [senderId, setSenderId] = useState(church.smsSenderId ?? '');
  const [approved, setApproved] = useState(church.smsSenderApproved);
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const fieldErrors = error instanceof ApiError ? error.fieldErrors : {};
  const allowed = church.planAllowsCustomSenderId;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await api.put(`/platform/churches/${church.id}/sms-sender`, { senderId: nullIfEmpty(senderId), approved });
      toast.success(senderId.trim() ? 'Sender ID saved.' : 'Sender ID removed.');
      onDone();
    } catch (err) {
      setError(err as Error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} title="Text-message sender ID" onClose={onClose}>
      <form onSubmit={submit} noValidate>
        {!allowed && (
          <div className="banner banner-warning">
            <div>
              The {church.planName} plan does not include its own sender ID, so this church sends as the default sender. Move the church to a plan that includes
              it (or switch it on for this plan under Plans) to set one.
            </div>
          </div>
        )}
        <p className="muted small">
          The name the church&apos;s members see on a text. Register it with the SMS provider first: until you tick &quot;Approved&quot;, the church keeps sending
          as the default sender. Clear the box to go back to the default sender.
        </p>
        <ErrorBanner error={error} />
        <Field label="Sender ID" htmlFor="sms-sender" hint="3 to 11 letters and digits, no spaces" errors={fieldErrors.senderId}>
          <input id="sms-sender" value={senderId} disabled={!allowed && !church.smsSenderId} autoCapitalize="characters" onChange={(e) => setSenderId(e.target.value.replace(/[^A-Za-z0-9]/g, '').slice(0, 11))} autoFocus />
        </Field>
        <div className="check-group">
          <label className="check">
            <input type="checkbox" checked={approved} disabled={!senderId.trim()} onChange={(e) => setApproved(e.target.checked)} /> Approved by the SMS provider
          </label>
        </div>
        <div className="form-actions dialog-actions">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy || (!allowed && senderId.trim() !== '')}>
            {busy ? 'Saving...' : 'Save'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function EditDialog({ open, church, onClose, onDone }: { open: boolean; church: ChurchDetail; onClose: () => void; onDone: () => void }) {
  const { toast } = useFeedback();
  const [name, setName] = useState(church.name);
  const [location, setLocation] = useState<ChurchLocation>({
    foundedOn: church.foundedOn ?? '',
    region: church.region ?? '',
    town: church.town ?? '',
    area: church.area ?? ''
  });
  const [contactName, setContactName] = useState(church.contactName ?? '');
  const [contactEmail, setContactEmail] = useState(church.contactEmail ?? '');
  const [contactPhone, setContactPhone] = useState(church.contactPhone ?? '');
  const [notes, setNotes] = useState(church.notes ?? '');
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const fieldErrors = error instanceof ApiError ? error.fieldErrors : {};

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await api.put(`/platform/churches/${church.id}`, {
        name: name.trim(),
        contactName: nullIfEmpty(contactName),
        contactEmail: nullIfEmpty(contactEmail),
        contactPhone: nullIfEmpty(contactPhone),
        notes: nullIfEmpty(notes),
        ...locationPayload(location)
      });
      toast.success('Details saved.');
      onDone();
    } catch (err) {
      setError(err as Error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} title="Edit details" onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <ErrorBanner error={error} />
        <Field label="Church name" htmlFor="ed-name" required errors={fieldErrors.name}>
          <input id="ed-name" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} autoFocus />
        </Field>
        <ChurchLocationFields idPrefix="ed" value={location} onChange={setLocation} errors={fieldErrors} />
        <Field label="Contact person" htmlFor="ed-cn" errors={fieldErrors.contactName}>
          <input id="ed-cn" value={contactName} maxLength={120} onChange={(e) => setContactName(e.target.value)} />
        </Field>
        <div className="form-row">
          <Field label="Contact email" htmlFor="ed-ce" errors={fieldErrors.contactEmail}>
            <input id="ed-ce" type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} />
          </Field>
          <Field label="Contact phone" htmlFor="ed-cp" errors={fieldErrors.contactPhone}>
            <input id="ed-cp" value={contactPhone} maxLength={30} onChange={(e) => setContactPhone(e.target.value)} />
          </Field>
        </div>
        <Field label="Notes" htmlFor="ed-notes" errors={fieldErrors.notes}>
          <textarea id="ed-notes" rows={3} value={notes} maxLength={1000} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        <div className="form-actions dialog-actions">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy || !name.trim()}>
            {busy ? 'Saving...' : 'Save'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
