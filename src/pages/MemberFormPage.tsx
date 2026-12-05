import { useEffect, useState, type FormEvent } from 'react';
import { useFeedback } from '../feedback/FeedbackProvider';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ApiError, api } from '../api/client';
import { fetchAll } from '../api/fetchAll';
import {
  GENDERS,
  HOUSEHOLD_ROLES,
  MARITAL_STATUSES,
  MEMBERSHIP_STATUSES,
  type Household,
  type Member,
  type MemberInput
} from '../api/types';
import { ErrorBanner, Spinner } from '../components/Feedback';
import { Field } from '../components/Field';
import { NewHouseholdPanel } from '../components/NewHouseholdPanel';
import { useAsync } from '../hooks/useAsync';
import { nullIfEmpty } from '../format';
import { syncManager } from '../offline/sync';

/** A network error from being offline, vs. one the server actually sent back (validation, 409, etc.) —
 *  only the former should be queued; a real rejection from the server must still be shown to the person. */
function isOffline(err: unknown): boolean {
  return !navigator.onLine || (err instanceof ApiError && err.status === 0);
}

interface FormState {
  firstName: string;
  otherNames: string;
  lastName: string;
  gender: string;
  dateOfBirth: string;
  maritalStatus: string;
  phone: string;
  email: string;
  address: string;
  membershipStatus: string;
  joinDate: string;
  baptismDate: string;
  householdId: string;
  householdRole: string;
}

const EMPTY: FormState = {
  firstName: '',
  otherNames: '',
  lastName: '',
  gender: 'Male',
  dateOfBirth: '',
  maritalStatus: 'Single',
  phone: '',
  email: '',
  address: '',
  membershipStatus: 'Active',
  joinDate: '',
  baptismDate: '',
  householdId: '',
  householdRole: ''
};

function fromMember(m: Member): FormState {
  return {
    firstName: m.firstName,
    otherNames: m.otherNames ?? '',
    lastName: m.lastName,
    gender: m.gender,
    dateOfBirth: m.dateOfBirth ?? '',
    maritalStatus: m.maritalStatus,
    phone: m.phone ?? '',
    email: m.email ?? '',
    address: m.address ?? '',
    membershipStatus: m.membershipStatus,
    joinDate: m.joinDate ?? '',
    baptismDate: m.baptismDate ?? '',
    householdId: m.householdId ?? '',
    householdRole: m.householdRole ?? ''
  };
}

function toInput(f: FormState): MemberInput {
  return {
    firstName: f.firstName.trim(),
    otherNames: nullIfEmpty(f.otherNames),
    lastName: f.lastName.trim(),
    gender: f.gender as MemberInput['gender'],
    dateOfBirth: nullIfEmpty(f.dateOfBirth),
    maritalStatus: f.maritalStatus as MemberInput['maritalStatus'],
    phone: nullIfEmpty(f.phone),
    email: nullIfEmpty(f.email),
    address: nullIfEmpty(f.address),
    membershipStatus: f.membershipStatus as MemberInput['membershipStatus'],
    joinDate: nullIfEmpty(f.joinDate),
    baptismDate: nullIfEmpty(f.baptismDate),
    householdId: nullIfEmpty(f.householdId),
    householdRole: f.householdId ? ((nullIfEmpty(f.householdRole) as MemberInput['householdRole']) ?? null) : null
  };
}

export function MemberFormPage() {
  const { toast } = useFeedback();
  const { id } = useParams<{ id: string }>();
  const isEdit = !!id;
  const navigate = useNavigate();

  const existing = useAsync(() => (id ? api.get<Member>(`/members/${id}`) : Promise.resolve(undefined)), [id]);
  const households = useAsync(() => fetchAll<Household>('/households'), []);
  const [createdHouseholds, setCreatedHouseholds] = useState<Household[]>([]);
  const [showNewHousehold, setShowNewHousehold] = useState(false);

  // the loaded list plus any household created during this visit (the list reloads in the background)
  const householdOptions = [
    ...(households.data ?? []),
    ...createdHouseholds.filter((c) => !(households.data ?? []).some((h) => h.id === c.id))
  ].sort((a, b) => a.name.localeCompare(b.name));

  const [form, setForm] = useState<FormState>(EMPTY);
  const [rowVersion, setRowVersion] = useState('');
  const [error, setError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (existing.data) {
      setForm(fromMember(existing.data));
      setRowVersion(existing.data.rowVersion);
    }
  }, [existing.data]);

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  const fieldErrors = error instanceof ApiError ? error.fieldErrors : {};
  const conflict = error instanceof ApiError && error.status === 409;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      if (isEdit) {
        const saved = await api.put<Member>(`/members/${id}`, { ...toInput(form), rowVersion });
        toast.success('Member updated.');
        navigate(`/members/${saved.id}`);
      } else {
        const created = await api.post<Member>('/members', toInput(form));
        toast.success('Member added.');
        navigate(`/members/${created.id}`);
      }
    } catch (err) {
      if (isOffline(err)) {
        try {
          if (isEdit) {
            await syncManager.enqueueUpdate(id!, toInput(form), rowVersion);
            toast.success("Saved on this device — it'll send once you're back online.");
            navigate(`/members/${id}`);
          } else {
            await syncManager.enqueueCreate(toInput(form));
            toast.success("Saved on this device — it'll send once you're back online.");
            navigate('/members');
          }
          return;
        } catch {
          // Dexie itself failed (private browsing, storage full) — fall through to the normal error path.
        }
      }
      setError(err as Error);
      setSaving(false);
    }
  }

  if (isEdit && existing.loading && !existing.data) return <Spinner />;
  if (isEdit && existing.error) return <ErrorBanner error={existing.error} onRetry={existing.reload} />;

  const hasHousehold = form.householdId !== '';

  return (
    <>
      <header className="page-header">
        <div>
          <Link to={isEdit ? `/members/${id}` : '/members'} className="small">
            ← Back
          </Link>
          <h1>{isEdit ? 'Edit member' : 'Add member'}</h1>
        </div>
      </header>

      <form className="card form" onSubmit={submit} noValidate>
        <ErrorBanner error={error} />
        {conflict && isEdit && (
          <div className="banner banner-warning">
            Someone else changed this member while you were editing.{' '}
            <button
              type="button"
              className="btn btn-small"
              onClick={() => {
                setError(null);
                setSaving(false);
                existing.reload();
              }}
            >
              Reload latest
            </button>
          </div>
        )}

        <div className="form-grid">
          <Field label="First name" htmlFor="firstName" required errors={fieldErrors.firstName}>
            <input id="firstName" value={form.firstName} onChange={(e) => set('firstName', e.target.value)} maxLength={100} />
          </Field>
          <Field label="Other names" htmlFor="otherNames" errors={fieldErrors.otherNames}>
            <input id="otherNames" value={form.otherNames} onChange={(e) => set('otherNames', e.target.value)} maxLength={100} />
          </Field>
          <Field label="Last name" htmlFor="lastName" required errors={fieldErrors.lastName}>
            <input id="lastName" value={form.lastName} onChange={(e) => set('lastName', e.target.value)} maxLength={100} />
          </Field>

          <Field label="Gender" htmlFor="gender" required errors={fieldErrors.gender}>
            <select id="gender" value={form.gender} onChange={(e) => set('gender', e.target.value)}>
              {GENDERS.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
          </Field>
          <Field label="Date of birth" htmlFor="dateOfBirth" errors={fieldErrors.dateOfBirth}>
            <input id="dateOfBirth" type="date" value={form.dateOfBirth} onChange={(e) => set('dateOfBirth', e.target.value)} />
          </Field>
          <Field label="Marital status" htmlFor="maritalStatus" errors={fieldErrors.maritalStatus}>
            <select id="maritalStatus" value={form.maritalStatus} onChange={(e) => set('maritalStatus', e.target.value)}>
              {MARITAL_STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </Field>

          <Field label="Phone" htmlFor="phone" errors={fieldErrors.phone}>
            <input id="phone" type="tel" value={form.phone} onChange={(e) => set('phone', e.target.value)} maxLength={30} />
          </Field>
          <Field label="Email" htmlFor="email" errors={fieldErrors.email}>
            <input id="email" type="email" value={form.email} onChange={(e) => set('email', e.target.value)} maxLength={200} />
          </Field>
          <Field label="Address" htmlFor="address" errors={fieldErrors.address}>
            <input id="address" value={form.address} onChange={(e) => set('address', e.target.value)} maxLength={300} />
          </Field>

          <Field label="Membership status" htmlFor="membershipStatus" errors={fieldErrors.membershipStatus}>
            <select id="membershipStatus" value={form.membershipStatus} onChange={(e) => set('membershipStatus', e.target.value)}>
              {MEMBERSHIP_STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </Field>
          <Field label="Join date" htmlFor="joinDate" errors={fieldErrors.joinDate}>
            <input id="joinDate" type="date" value={form.joinDate} onChange={(e) => set('joinDate', e.target.value)} />
          </Field>
          <Field label="Baptism date" htmlFor="baptismDate" errors={fieldErrors.baptismDate}>
            <input id="baptismDate" type="date" value={form.baptismDate} onChange={(e) => set('baptismDate', e.target.value)} />
          </Field>

          <Field label="Household" htmlFor="householdId" errors={fieldErrors.householdId} hint="Not listed yet? Create one below.">
            <select
              id="householdId"
              value={form.householdId}
              onChange={(e) => set('householdId', e.target.value)}
              disabled={households.loading && !households.data}
            >
              <option value="">None</option>
              {householdOptions.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Household role" htmlFor="householdRole" errors={fieldErrors.householdRole}>
            <select
              id="householdRole"
              value={hasHousehold ? form.householdRole : ''}
              onChange={(e) => set('householdRole', e.target.value)}
              disabled={!hasHousehold}
            >
              <option value="">—</option>
              {HOUSEHOLD_ROLES.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </Field>
        </div>

        {showNewHousehold ? (
          <NewHouseholdPanel
            defaultName={form.lastName.trim() ? `${form.lastName.trim()} Family` : ''}
            defaultAddress={form.address}
            onCancel={() => setShowNewHousehold(false)}
            onCreated={(h) => {
              setCreatedHouseholds((prev) => [...prev, h]);
              setForm((f) => ({ ...f, householdId: h.id, householdRole: f.householdRole || 'Head' }));
              setShowNewHousehold(false);
              households.reload();
            }}
          />
        ) : (
          <p>
            <button type="button" className="btn btn-small" onClick={() => setShowNewHousehold(true)}>
              + New household
            </button>
          </p>
        )}

        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving...' : isEdit ? 'Save changes' : 'Create member'}
          </button>
          <Link to={isEdit ? `/members/${id}` : '/members'} className="btn">
            Cancel
          </Link>
        </div>
      </form>
    </>
  );
}
