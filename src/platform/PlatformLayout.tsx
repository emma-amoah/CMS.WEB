import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { ThemeToggle } from '../components/ThemeToggle';

const LINKS = [
  { to: '/platform', label: 'Overview', end: true },
  { to: '/platform/churches', label: 'Churches', end: false },
  { to: '/platform/plans', label: 'Plans', end: false },
  { to: '/platform/sms', label: 'Text credit', end: false },
  { to: '/platform/activity', label: 'Activity', end: false }
];

/** The back office: its own frame so it never looks like a church's app. */
export function PlatformLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  async function signOut() {
    setBusy(true);
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="platform-shell">
      <header className="platform-bar">
        <div className="platform-bar-inner">
          <div className="platform-brand">
            <img src="/brand/wordmark-light.png" alt="Overseer" width={110} height={31} />
            <span className="platform-tag">Back office</span>
          </div>
          <nav className="platform-nav" aria-label="Back office">
            {LINKS.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => `platform-link${isActive ? ' active' : ''}`}>
                {l.label}
              </NavLink>
            ))}
          </nav>
          <div className="platform-user">
            <ThemeToggle />
            <span className="platform-name">{user?.fullName}</span>
            <button type="button" className="btn btn-small" onClick={() => setConfirming(true)}>
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="platform-content">
        <ErrorBoundary key={location.pathname} scope="page">
          <Outlet />
        </ErrorBoundary>
      </main>

      <ConfirmDialog
        open={confirming}
        title="Sign out?"
        message="You will need to sign in again to continue."
        confirmLabel="Sign out"
        busy={busy}
        onConfirm={signOut}
        onCancel={() => setConfirming(false)}
      />
    </div>
  );
}
