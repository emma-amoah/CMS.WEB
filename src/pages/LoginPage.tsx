import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { LoginIcon } from '../auth/LoginIcons';
import { getStoredChurchCode, MULTI_TENANT, PRODUCT_NAME, storeChurchCode } from '../branding/BrandingContext';
import { ThemeToggle } from '../components/ThemeToggle';
import { ApiError, api } from '../api/client';
import { ErrorBanner, Spinner, SuccessBanner } from '../components/Feedback';

/** Plain words for every way sign-in can fail. One message for a wrong email or a wrong password, so nobody can tell which accounts exist. */
function signInMessage(err: unknown): string {
  if (err instanceof ApiError) {
    // Two sign-in refusals that come after a correct password, so they can be explained plainly
    if (err.status === 401 && /confirm your email|church code/i.test(err.message)) return err.message;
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
  const [showPassword, setShowPassword] = useState(false);
  const [resent, setResent] = useState(false);

  if (loading) return <Spinner label="Restoring your session..." />;
  // The platform owner belongs in the back office, even if the last page was a church page.
  if (user) return <Navigate to={hasAnyRole('SuperAdmin') && !from.startsWith('/platform') ? '/platform' : from} replace />;

  async function resendConfirmation() {
    try {
      await api.post('/signup/resend', { email: email.trim() }, false);
    } catch {
      // the same quiet answer whatever happens
    }
    setResent(true);
  }

  const unconfirmed = !!error && /confirm your email/i.test(error.message);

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
    <div className="login-wrap lg">
      <div className="auth-theme">
        <ThemeToggle />
      </div>
      <form className="lg-card" onSubmit={submit}>
        <div className="lg-tile">
          <img src="/brand/emblem.png" alt={PRODUCT_NAME} width={66} height={64} />
        </div>
        <h1>Welcome back</h1>
        <p className="lg-sub">Sign in to continue</p>

        <SuccessBanner message={notice} />
        <ErrorBanner error={error} />
        {unconfirmed && email.trim() && (
          <p className="lg-forgot">
            {resent ? 'If that email has an unconfirmed church, a new link is on its way.' : <button type="button" className="btn-link" onClick={() => void resendConfirmation()}>Send the confirmation link again</button>}
          </p>
        )}

        {MULTI_TENANT && (
          <div className="lg-field">
            <label htmlFor="church" className="sr-only">
              Church code
            </label>
            <LoginIcon name="church" />
            <input
              id="church"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              autoFocus
              placeholder="Church code (needed for staff)"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
          </div>
        )}

        <div className="lg-field">
          <label htmlFor="email" className="sr-only">
            Email
          </label>
          <LoginIcon name="mail" />
          <input
            id="email"
            type="email"
            autoComplete="username"
            required
            autoFocus={!MULTI_TENANT}
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <div className="lg-field">
          <label htmlFor="password" className="sr-only">
            Password
          </label>
          <LoginIcon name="lock" />
          <input
            id="password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            required
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button
            type="button"
            className="lg-eye"
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            aria-pressed={showPassword}
            onClick={() => setShowPassword((v) => !v)}
          >
            <LoginIcon name={showPassword ? 'eyeOff' : 'eye'} />
          </button>
        </div>

        <p className="lg-forgot">
          <Link to="/forgot-password">Forgot your password?</Link>
        </p>

        <button type="submit" className="lg-submit" disabled={busy}>
          {busy ? 'Signing in...' : 'Sign in'}
          <span className="lg-arrow" aria-hidden="true">
            <LoginIcon name="arrow" />
          </span>
        </button>
        {MULTI_TENANT && (
          <p className="lg-signup">
            New church? <Link to="/signup">Start your free trial</Link>
          </p>
        )}
      </form>
      <p className="lg-foot">{PRODUCT_NAME} &middot; Church management</p>
      <p className="lg-foot lg-legal">
        <Link to="/terms">Terms</Link> &middot; <Link to="/privacy">Privacy</Link> &middot; <Link to="/refunds">Refunds</Link>
      </p>
    </div>
  );
}
