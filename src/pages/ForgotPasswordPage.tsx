import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { AuthBrand } from '../branding/BrandLogo';
import { ThemeToggle } from '../components/ThemeToggle';
import { ErrorBanner } from '../components/Feedback';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await api.post('/auth/forgot-password', { email: email.trim() }, false);
      setSent(true);
    } catch (err) {
      setError(err as Error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-wrap">
      <div className="auth-theme">
        <ThemeToggle />
      </div>
      <div className="card login-card">
        <AuthBrand bare />
        <h1>Forgot your password?</h1>

        {sent ? (
          <>
            {/* The API answers the same way whether or not the address exists, so this wording must not promise an email */}
            <p className="muted">
              If an account exists for <strong>{email.trim()}</strong>, a reset link is on its way. It expires in one hour.
            </p>
            <p className="small muted">Nothing arrived? Check your spam folder, or ask an administrator to reset it for you.</p>
            <Link to="/login" className="btn btn-block">
              Back to sign in
            </Link>
          </>
        ) : (
          <form onSubmit={submit}>
            <p className="muted">Enter your email and we will send you a link to choose a new password.</p>
            <ErrorBanner error={error} />

            <div className="field">
              <label htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                autoComplete="username"
                required
                autoFocus
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
              {busy ? 'Sending...' : 'Send reset link'}
            </button>
            <p className="center small">
              <Link to="/login">Back to sign in</Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
