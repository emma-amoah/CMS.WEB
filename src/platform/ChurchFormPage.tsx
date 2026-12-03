import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiError, api } from '../api/client';
import type { ChurchDetail, Plan } from '../api/platformTypes';
import { ErrorBanner, Spinner } from '../components/Feedback';
import { ChurchLocationFields, EMPTY_LOCATION, locationPayload, type ChurchLocation } from '../components/ChurchLocationFields';
import { Field } from '../components/Field';
import { useFeedback } from '../feedback/FeedbackProvider';
import { useAsync } from '../hooks/useAsync';
import { nullIfEmpty } from '../format';

/** Turns "Grace Chapel International" into "grace-chapel-international" as a starting church code. */
function suggestCode(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 30);
}

export function ChurchFormPage() {
  const { toast } = useFeedback();
  const navigate = useNavigate();
  const plans = useAsync(() => api.get<Plan[]>('/platform/plans'), []);

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [codeTouched, setCodeTouched] = useState(false);
  const [location, setLocation] = useState<ChurchLocation>(EMPTY_LOCATION);
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [planId, setPlanId] = useState('');
  const [cycle, setCycle] = useState('Monthly');
  const [trialDays, setTrialDays] = useState(14);
  const [error, setError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);

  const fieldErrors = error instanceof ApiError ? error.fieldErrors : {};
  const active = (plans.data ?? []).filter((p) => p.isActive);
  const chosenPlan = planId || active[0]?.id || '';

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const created = await api.post<ChurchDetail>('/platform/churches', {
        name: name.trim(),
        code: code.trim().toLowerCase(),
        ...locationPayload(location),
        contactName: nullIfEmpty(contactName),
        contactEmail: nullIfEmpty(contactEmail),
        contactPhone: nullIfEmpty(contactPhone),
        notes: nullIfEmpty(notes),
        planId: chosenPlan,
        billingCycle: cycle,
        trialDays,
        adminEmail: nullIfEmpty(adminEmail),
        adminFullName: nullIfEmpty(adminName)
      });
      toast.success(
        adminEmail.trim()
          ? `${created.name} was added. An email is on its way to ${adminEmail.trim()} to set a password.`
          : `${created.name} was added.`
      );
      navigate(`/platform/churches/${created.id}`);
    } catch (err) {
      setError(err as Error);
      setSaving(false);
    }
  }

  if (plans.loading && !plans.data) return <Spinner />;

  return (
    <>
      <header className="page-header">
        <div>
          <Link to="/platform/churches" className="small">
            ← Churches
          </Link>
          <h1>Add church</h1>
        </div>
      </header>

      <form className="card form narrow-form" onSubmit={submit} noValidate>
        <ErrorBanner error={error} />
        <ErrorBanner error={plans.error} onRetry={plans.reload} />

        <Field label="Church name" htmlFor="name" required errors={fieldErrors.name}>
          <input
            id="name"
            value={name}
            maxLength={120}
            autoFocus
            onChange={(e) => {
              setName(e.target.value);
              if (!codeTouched) setCode(suggestCode(e.target.value));
            }}
          />
        </Field>
        <Field label="Church code" htmlFor="code" required errors={fieldErrors.code} hint="What the church types at sign-in. Lower-case letters, numbers and hyphens. It cannot be changed later.">
          <input
            id="code"
            value={code}
            maxLength={30}
            autoCapitalize="none"
            spellCheck={false}
            onChange={(e) => {
              setCode(e.target.value);
              setCodeTouched(true);
            }}
          />
        </Field>
        <ChurchLocationFields idPrefix="new-church" value={location} onChange={setLocation} errors={fieldErrors} />

        <div className="form-row">
          <Field label="Plan" htmlFor="plan" required>
            <select id="plan" value={chosenPlan} onChange={(e) => setPlanId(e.target.value)}>
              {active.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Billing" htmlFor="cycle">
            <select id="cycle" value={cycle} onChange={(e) => setCycle(e.target.value)}>
              <option>Monthly</option>
              <option>Yearly</option>
            </select>
          </Field>
          <Field label="Free trial (days)" htmlFor="trial" hint="0 = no trial" errors={fieldErrors.trialDays}>
            <input id="trial" type="number" min={0} max={90} value={trialDays} onChange={(e) => setTrialDays(Number(e.target.value))} />
          </Field>
        </div>

        <Field label="Contact person" htmlFor="contactName" errors={fieldErrors.contactName}>
          <input id="contactName" value={contactName} maxLength={120} onChange={(e) => setContactName(e.target.value)} />
        </Field>
        <div className="form-row">
          <Field label="Contact email" htmlFor="contactEmail" errors={fieldErrors.contactEmail}>
            <input id="contactEmail" type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} />
          </Field>
          <Field label="Contact phone" htmlFor="contactPhone" errors={fieldErrors.contactPhone}>
            <input id="contactPhone" value={contactPhone} maxLength={30} onChange={(e) => setContactPhone(e.target.value)} />
          </Field>
        </div>

        <h2 className="form-section">First administrator</h2>
        <p className="muted small">
          Optional. This person runs the church inside Overseer. They get an email with a link to choose their own password. You can
          also leave this empty and add them later.
        </p>
        <div className="form-row">
          <Field label="Full name" htmlFor="adminName" errors={fieldErrors.adminFullName}>
            <input id="adminName" value={adminName} maxLength={150} onChange={(e) => setAdminName(e.target.value)} />
          </Field>
          <Field label="Email" htmlFor="adminEmail" errors={fieldErrors.adminEmail} hint="Must not already be used by another account.">
            <input id="adminEmail" type="email" autoComplete="off" value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} />
          </Field>
        </div>

        <Field label="Notes" htmlFor="notes" errors={fieldErrors.notes}>
          <textarea id="notes" rows={3} value={notes} maxLength={1000} onChange={(e) => setNotes(e.target.value)} />
        </Field>

        <div className="form-actions">
          <Link to="/platform/churches" className="btn">
            Cancel
          </Link>
          <button type="submit" className="btn btn-primary" disabled={saving || !name.trim() || !code.trim() || !chosenPlan}>
            {saving ? 'Saving...' : 'Add church'}
          </button>
        </div>
      </form>
    </>
  );
}
