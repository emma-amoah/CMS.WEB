import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { AuthBrand } from '../branding/BrandLogo';
import { ThemeToggle } from '../components/ThemeToggle';
import { ErrorBanner } from '../components/Feedback';
import { Field } from '../components/Field';
import { PasswordInput, checkNewPassword } from '../components/PasswordInput';

/** Opened from the emailed link: /reset-password?email=...&token=... */
export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { logout } = useAuth();

  // Read the link once, then take the token out of the address bar and browser history
  const [email] = useState(params.get('email') ?? '');
  const [token] = useState(params.get('token') ?? '');
  useEffect(() => {
    if (params.has('token')) navigate('/reset-password', { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);

  if (!email || !token) {
    return (
      <div className="login-wrap">
      <div className="auth-theme">
        <ThemeToggle />
      </div>
        <div className="card login-card">
          <AuthBrand bare />
        <h1>Reset link not valid</h1>
          <p className="muted">This link is incomplete. Open the link from your email again, or request a new one.</p>
          <Link to="/forgot-password" className="btn btn-primary btn-block">
            Request a new link
          </Link>
        </div>
      </div>
    );
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const problem = checkNewPassword(password, confirm);
    if (problem) {
      setError(new Error(problem));
      return;
    }

    setBusy(true);
    try {
      await api.post('/auth/reset-password', { email, token, newPassword: password }, false);
      // Every session was revoked by the API; clear this browser's copy too
      await logout();
      navigate('/login', { replace: true, state: { notice: 'Your password was reset. Sign in with the new one.' } });
    } catch (err) {
      setError(err as Error);
      setBusy(false);
    }
  }

  return (
    <div className="login-wrap">
      <div className="auth-theme">
        <ThemeToggle />
      </div>
      <form className="card login-card" onSubmit={submit} noValidate>
        <AuthBrand bare />
        <h1>Choose a new password</h1>
        <p className="muted">
          For <strong>{email}</strong>
        </p>

        <ErrorBanner error={error} />
        {error && /invalid or expired/i.test(error.message) && (
          <p className="small">
            <Link to="/forgot-password">Request a new link</Link>
          </p>
        )}

        <Field label="New password" htmlFor="newPassword" required hint="At least 10 characters">
          <PasswordInput id="newPassword" value={password} onChange={setPassword} autoComplete="new-password" show={show} autoFocus />
        </Field>
        <Field label="Confirm new password" htmlFor="confirmPassword" required>
          <PasswordInput id="confirmPassword" value={confirm} onChange={setConfirm} autoComplete="new-password" show={show} />
        </Field>
        <label className="check" style={{ marginBottom: '1rem' }}>
          <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />
          Show passwords
        </label>

        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? 'Saving...' : 'Reset password'}
        </button>
      </form>
    </div>
  );
}
