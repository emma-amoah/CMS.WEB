import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { ErrorBanner } from './Feedback';
import { Field } from './Field';
import { PasswordInput, checkNewPassword } from './PasswordInput';

export function ChangePasswordForm() {
  const navigate = useNavigate();
  const { logout } = useAuth();

  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!current) {
      setError(new Error('Enter your current password.'));
      return;
    }
    const problem = checkNewPassword(password, confirm);
    if (problem) {
      setError(new Error(problem));
      return;
    }
    if (password === current) {
      setError(new Error('The new password must be different from the current one.'));
      return;
    }

    setBusy(true);
    try {
      await api.post('/auth/change-password', { currentPassword: current, newPassword: password });
      // The API signs out every device (including this one) when a password changes
      await logout();
      navigate('/login', { replace: true, state: { notice: 'Password changed. Sign in again with the new one.' } });
    } catch (err) {
      setError(err as Error);
      setBusy(false);
    }
  }

  return (
    <form className="card form narrow-form" onSubmit={submit} noValidate>
        <h2>Change password</h2>
        <p className="muted small">After you change it you will be signed out on every device and asked to sign in again.</p>
        <ErrorBanner error={error} />

        <Field label="Current password" htmlFor="currentPassword" required>
          <PasswordInput id="currentPassword" value={current} onChange={setCurrent} autoComplete="current-password" show={show} />
        </Field>
        <Field label="New password" htmlFor="newPassword" required hint="At least 10 characters">
          <PasswordInput id="newPassword" value={password} onChange={setPassword} autoComplete="new-password" show={show} />
        </Field>
        <Field label="Confirm new password" htmlFor="confirmPassword" required>
          <PasswordInput id="confirmPassword" value={confirm} onChange={setConfirm} autoComplete="new-password" show={show} />
        </Field>
        <label className="check">
          <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />
          Show passwords
        </label>

        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving...' : 'Change password'}
          </button>
        </div>
    </form>
  );
}
