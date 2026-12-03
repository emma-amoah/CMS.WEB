import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useFeedback } from '../feedback/FeedbackProvider';
import { ApiError, api } from '../api/client';
import type { Member, MyProfileInput } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { ErrorBanner, Spinner } from '../components/Feedback';
import { Field } from '../components/Field';
import { Icon, type IconName } from '../components/Icons';
import { MemberPhoto } from '../components/MemberPhoto';
import { MyActivity } from '../components/MyActivity';
import { SignOutCard } from '../components/SignOutCard';
import { useAsync } from '../hooks/useAsync';
import { formatDate, nullIfEmpty } from '../format';

function MenuRow({ icon, title, hint, to, onClick, expanded }: { icon: IconName; title: string; hint: string; to?: string; onClick?: () => void; expanded?: boolean }) {
  const body = (
    <>
      <span className="profile-row-icon">
        <Icon name={icon} />
      </span>
      <span className="profile-row-text">
        <strong>{title}</strong>
        <span className="muted small">{hint}</span>
      </span>
      <span className="profile-row-chevron">
        <Icon name="chevronRight" />
      </span>
    </>
  );
  return to ? (
    <Link to={to} className="profile-row">
      {body}
    </Link>
  ) : (
    <button type="button" className="profile-row" onClick={onClick} aria-expanded={expanded}>
      {body}
    </button>
  );
}

function ProfileContent() {
  const { toast } = useFeedback();
  const { user } = useAuth();
  const { data: member, error: loadError, loading, reload } = useAsync(() => api.get<Member>('/members/me'), []);

  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [rowVersion, setRowVersion] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [editing, setEditing] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (member) {
      setPhone(member.phone ?? '');
      setEmail(member.email ?? '');
      setAddress(member.address ?? '');
      setRowVersion(member.rowVersion);
    }
  }, [member]);

  useEffect(() => {
    if (!editing) return;
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    formRef.current?.querySelector<HTMLInputElement>('input')?.focus({ preventScroll: true });
  }, [editing]);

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
      toast.success('Your details were updated.');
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

      <div className="profile-page">
        <section className="card profile-hero" aria-label="Your profile">
          <MemberPhoto basePath="/members/me" name={member.fullName} hasPhoto={member.hasPhoto} canEdit onChanged={reload} />
          <h2 className="profile-name">{member.fullName}</h2>
          <p className="profile-email">{member.email ?? user?.email}</p>
          {member.memberNumber && (
            <p className="small">
              Member ID: <strong className="mono">{member.memberNumber}</strong>
            </p>
          )}
          <p className="muted small">
            {member.membershipStatus}
            {member.joinDate ? ` · member since ${formatDate(member.joinDate)}` : ''}
          </p>
          {member.householdName && <p className="small">Household: {member.householdName}</p>}
          <button type="button" className="btn btn-pill with-icon profile-edit" onClick={() => setEditing(true)}>
            <Icon name="edit" />
            Edit profile
          </button>
        </section>

        <div className="profile-main">
          <nav className="card profile-menu" aria-label="Profile shortcuts">
            <MenuRow icon="profile" title="Contact details" hint="Phone, email and address" onClick={() => setEditing((v) => !v)} expanded={editing} />
            <MenuRow icon="giving" title="Give" hint="Send a gift by mobile money" to="/give" />
            <MenuRow icon="key" title="Change password" hint="Keep your account safe" to="/me/password" />
            <MenuRow icon="settings" title="Settings" hint="Appearance" to="/settings" />
          </nav>

          {editing && (
            <form ref={formRef} className="card form" onSubmit={submit} noValidate>
              <h2>Contact details</h2>
              <p className="muted small">Other details are managed by church staff.</p>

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
                <button type="button" className="btn" onClick={() => setEditing(false)}>
                  Close
                </button>
              </div>
            </form>
          )}

          <MyActivity />
        </div>
      </div>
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
