import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { AuthBrand } from '../branding/BrandLogo';
import { getStoredChurchCode, MULTI_TENANT, storeChurchCode } from '../branding/BrandingContext';
import { ThemeToggle } from '../components/ThemeToggle';
import { ApiError } from '../api/client';
import { ErrorBanner, Spinner, SuccessBanner } from '../components/Feedback';

/** Plain words for every way sign-in can fail. One message for a wrong email or a wrong password, so nobody can tell which accounts exist. */
function signInMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 401 || err.status === 400) return 'Incorrect email or password. Check them and try again. After several wrong attempts, sign-in pauses for 15 minutes; "Forgot your password?" can help.';
    if (err.status === 403) return 'This account cannot sign in. Contact your church administrator.';
    if (err.status === 429) return 'Too many attempts. Please wait a minute and try again.';
    if (err.status === 0) return "Can't reach the server. Check your internet connection and try again.";
    if (err.status >= 500) return 'Something went wrong on our side. Please try again in a moment.';
  }
  return 'Could not sign in. Please try again.';
}

export function LoginPage() {
  const { user, loading, login, hasAnyRole, notice: authNotice } = useAuth();
  const location = useLocation();
  const state = location.state as { from?: string; notice?: string } | null;
  const from = state?.from ?? '/';
  const notice = state?.notice ?? authNotice;

  const [code, setCode] = useState(getStoredChurchCode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);

  if (loading) return <Spinner label="Restoring your session..." />;
  // The platform owner belongs in the back office, even if the last page was a church page.
  if (user) return <Navigate to={hasAnyRole('SuperAdmin') && !from.startsWith('/platform') ? '/platform' : from} replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      storeChurchCode(code);
      await login(email.trim(), password, MULTI_TENANT ? code.trim().toLowerCase() : undefined);
    } catch (err) {
      setError(new Error(signInMessage(err)));
      setPassword('');
      setBusy(false);
    }
  }

  return (
    <div className="login-wrap">
      <div className="auth-theme">
        <ThemeToggle />
      </div>
      <form className="card login-card" onSubmit={submit}>
        <AuthBrand subtitle="Sign in to continue" />

        <SuccessBanner message={notice} />
        <ErrorBanner error={error} />

        {MULTI_TENANT && (
          <div className="field">
            <label htmlFor="church">Church code</label>
            <input
              id="church"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              autoFocus
              placeholder="e.g. gracechapel"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
            <div className="hint">Leave empty if you sign in to the OVERSEER back office.</div>
          </div>
        )}

        <div className="field">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            autoComplete="username"
            required
            autoFocus={!MULTI_TENANT}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? 'Signing in...' : 'Sign in'}
        </button>
        <p className="center small">
          <Link to="/forgot-password">Forgot your password?</Link>
        </p>
      </form>
    </div>
  );
}
