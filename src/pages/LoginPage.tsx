import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { AuthBrand, PoweredBy } from '../branding/BrandLogo';
import { MULTI_TENANT, useBranding } from '../branding/BrandingContext';
import { ThemeToggle } from '../components/ThemeToggle';
import { ErrorBanner, Spinner, SuccessBanner } from '../components/Feedback';

export function LoginPage() {
  const { user, loading, login } = useAuth();
  const location = useLocation();
  const state = location.state as { from?: string; notice?: string } | null;
  const from = state?.from ?? '/';
  const notice = state?.notice ?? null;

  const { churchCode, setChurchCode } = useBranding();
  const [code, setCode] = useState(churchCode ?? '');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);

  if (loading) return <Spinner label="Restoring your session..." />;
  if (user) return <Navigate to={from} replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (MULTI_TENANT) setChurchCode(code);
      await login(email.trim(), password, MULTI_TENANT ? code.trim().toLowerCase() : undefined);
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
              required
              autoFocus
              placeholder="e.g. gracechapel"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              onBlur={() => setChurchCode(code)}
            />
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
        <PoweredBy />
      </form>
    </div>
  );
}
