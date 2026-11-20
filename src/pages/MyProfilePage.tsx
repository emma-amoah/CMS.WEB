import { useEffect, useState, type FormEvent } from 'react';
import { ApiError, api } from '../api/client';
import type { Member, MyProfileInput } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { ErrorBanner, Spinner, SuccessBanner } from '../components/Feedback';
import { Field } from '../components/Field';
import { MemberPhoto } from '../components/MemberPhoto';
import { MyActivity } from '../components/MyActivity';
import { SignOutCard } from '../components/SignOutCard';
import { useAsync } from '../hooks/useAsync';
import { formatDate, nullIfEmpty } from '../format';

function ProfileContent() {
  const { user } = useAuth();
  const { data: member, error: loadError, loading, reload } = useAsync(() => api.get<Member>('/members/me'), []);

  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [rowVersion, setRowVersion] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (member) {
      setPhone(member.phone ?? '');
      setEmail(member.email ?? '');
      setAddress(member.address ?? '');
      setRowVersion(member.rowVersion);
    }
  }, [member]);

  if (loading && !member) return <Spinner />;

  // The API answers 404 when this sign-in account is not linked to a member record
  if (loadError instanceof ApiError && loadError.status === 404) {
    return (
      <>
        <header className="page-header">
          <h1>My profile</h1>
        </header>
        <div className="card">
          <p>
            Your account ({user?.email}) is not linked to a member record yet. Ask an administrator to link it so you can
            view and update your details here.
          </p>
        </div>
      </>
    );
  }

  if (loadError) return <ErrorBanner error={loadError} onRetry={reload} />;
  if (!member) return null;

  const fieldErrors = error instanceof ApiError ? error.fieldErrors : {};

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSaving(true);
    try {
      const body: MyProfileInput = {
        phone: nullIfEmpty(phone),
        email: nullIfEmpty(email),
        address: nullIfEmpty(address),
        rowVersion
      };
      const saved = await api.put<Member>('/members/me', body);
      setRowVersion(saved.rowVersion);
      setNotice('Your details were updated.');
    } catch (err) {
      setError(err as Error);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <header className="page-header">
        <h1>My profile</h1>
      </header>

      <div className="detail-layout">
        <div className="card">
          <MemberPhoto basePath="/members/me" name={member.fullName} hasPhoto={member.hasPhoto} canEdit onChanged={reload} />
          <h2 className="center">{member.fullName}</h2>
          <p className="center muted small">
            {member.membershipStatus}
            {member.joinDate ? ` · member since ${formatDate(member.joinDate)}` : ''}
          </p>
          {member.householdName && <p className="center small">Household: {member.householdName}</p>}
        </div>

        <form className="card form" onSubmit={submit} noValidate>
          <h2>Contact details</h2>
          <p className="muted small">Other details are managed by church staff.</p>

          <SuccessBanner message={notice} />
          <ErrorBanner error={error} />
          {error instanceof ApiError && error.status === 409 && (
            <div className="banner banner-warning">
              Your details changed elsewhere.{' '}
              <button
                type="button"
                className="btn btn-small"
                onClick={() => {
                  setError(null);
                  reload();
                }}
              >
                Reload latest
              </button>
            </div>
          )}

          <Field label="Phone" htmlFor="phone" errors={fieldErrors.phone}>
            <input id="phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={30} />
          </Field>
          <Field label="Email" htmlFor="email" errors={fieldErrors.email}>
            <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={200} />
          </Field>
          <Field label="Address" htmlFor="address" errors={fieldErrors.address}>
            <input id="address" value={address} onChange={(e) => setAddress(e.target.value)} maxLength={300} />
          </Field>

          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </form>
      </div>

      <MyActivity />
    </>
  );
}

export function MyProfilePage() {
  return (
    <>
      <ProfileContent />
      <SignOutCard />
    </>
  );
}
