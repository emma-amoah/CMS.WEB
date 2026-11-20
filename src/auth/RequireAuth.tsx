import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import type { RoleName } from '../api/types';
import { Spinner } from '../components/Feedback';
import { useAuth } from './AuthContext';

interface Props {
  /** When given, the user needs at least one of these roles. */
  roles?: RoleName[];
  /** Omit when used as a layout route: the nested routes are rendered instead. */
  children?: ReactNode;
}

/**
 * Sends signed-out visitors to /login and shows a "no access" message for the wrong role.
 * This only improves the experience: the API enforces the same rules on every request.
 */
export function RequireAuth({ roles, children }: Props) {
  const { user, loading, hasAnyRole } = useAuth();
  const location = useLocation();

  if (loading) return <Spinner label="Restoring your session..." />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;

  if (roles && !hasAnyRole(...roles)) {
    return (
      <div className="card narrow">
        <h1>No access</h1>
        <p className="muted">Your role does not allow you to open this page.</p>
      </div>
    );
  }

  return children ? <>{children}</> : <Outlet />;
}
