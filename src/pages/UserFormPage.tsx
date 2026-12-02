import { useState, type FormEvent } from 'react';
import { useFeedback } from '../feedback/FeedbackProvider';
import { Link, useNavigate } from 'react-router-dom';
import { ApiError, api } from '../api/client';
import { ROLE_NAMES, type Member, type MemberLookup, type User } from '../api/types';
import { useRoles } from '../hooks/useRoles';
import { ErrorBanner } from '../components/Feedback';
import { Field } from '../components/Field';
import { MemberPicker } from '../components/MemberPicker';

export function UserFormPage() {
  const { toast } = useFeedback();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('Member');
  const roles = useRoles();
  const roleOptions = roles.data ?? [...ROLE_NAMES].map((name) => ({ id: name, name, description: null }));
  const [member, setMember] = useState<MemberLookup | null>(null);
  const [memberNote, setMemberNote] = useState<string | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);
  // set when the account was created but linking it to the member failed
  const [partial, setPartial] = useState<string | null>(null);

  const fieldErrors = error instanceof ApiError ? error.fieldErrors : {};

  async function pickMember(picked: MemberLookup | null) {
    setMember(picked);
    setMemberNote(null);
    if (!picked) return;

    try {
      const full = await api.get<Member>(`/members/${picked.id}`);
      if (full.userId) {
        setMember(null);
        setMemberNote(`${full.fullName} already has a sign-in account. Unlink it on the member's page first.`);
        return;
      }
      // Save typing: fill what is still empty from the member record (editable)
      setFullName((current) => current.trim() || full.fullName);
      setEmail((current) => current.trim() || full.email || '');
    } catch (e) {
      setMember(null);
      setError(e as Error);
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setPartial(null);
    setSaving(true);

    let created: User;
    try {
      created = await api.post<User>('/users', { fullName: fullName.trim(), email: email.trim(), password, role });
    } catch (err) {
      setError(err as Error);
      setSaving(false);
      return;
    }

    if (member) {
      try {
        await api.put(`/members/${member.id}/user-link`, { userId: created.id });
      } catch (err) {
        // The account exists now, so do not let the person create it a second time
        setPartial(`The account for ${created.email} was created, but it could not be linked to ${member.fullName}: ${(err as Error).message}`);
        setSaving(false);
        return;
      }
    }
    toast.success(`${created.fullName} can now sign in.`);
    navigate('/users');
  }

  return (
    <>
      <header className="page-header">
        <div>
          <Link to="/users" className="small">
            ← Users
          </Link>
          <h1>New user</h1>
        </div>
      </header>

      {partial ? (
        <div className="card narrow-form">
          <div className="banner banner-warning">{partial}</div>
          <p className="muted small">You can link it later from the member's page.</p>
          <Link to="/users" className="btn btn-primary">
            Back to users
          </Link>
        </div>
      ) : (
        <form className="card form narrow-form" onSubmit={submit} noValidate>
          <ErrorBanner error={error} />

          <Field
            label="Link to a member"
            htmlFor="memberSearch"
            hint="Optional. Search for the member this account belongs to, so they can see their own profile. Name and email are filled in for you."
          >
            <MemberPicker id="memberSearch" value={member} onChange={(m) => void pickMember(m)} emptyLabel="No member selected" />
          </Field>
          {memberNote && <div className="banner banner-warning">{memberNote}</div>}

          <Field label="Full name" htmlFor="fullName" required errors={fieldErrors.fullName}>
            <input id="fullName" value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={150} />
          </Field>
          <Field label="Email" htmlFor="email" required errors={fieldErrors.email}>
            <input id="email" type="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={256} />
          </Field>
          <Field
            label="Temporary password"
            htmlFor="password"
            required
            errors={fieldErrors.password}
            hint="At least 10 characters. Ask the person to change it after their first sign-in."
          >
            <input
              id="password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              maxLength={100}
            />
          </Field>
          <Field label="Role" htmlFor="role" required errors={fieldErrors.role}>
            <select id="role" value={role} onChange={(e) => setRole(e.target.value)}>
              {roleOptions.map((r) => (
                <option key={r.id}>{r.name}</option>
              ))}
            </select>
            {roleOptions.find((r) => r.name === role)?.description && (
              <p className="muted small">{roleOptions.find((r) => r.name === role)?.description}</p>
            )}
          </Field>

          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Creating...' : 'Create user'}
            </button>
            <Link to="/users" className="btn">
              Cancel
            </Link>
          </div>
        </form>
      )}
    </>
  );
}
