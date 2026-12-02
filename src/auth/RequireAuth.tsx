import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import type { RoleName } from '../api/types';
import { Spinner } from '../components/Feedback';
import type { Permission } from './permissions';
import { LockScreen, SetPinScreen } from './PinScreens';
import { useAuth } from './AuthContext';

interface Props {
  /** When given, the user needs at least one of these roles. */
  roles?: RoleName[];
  /** When given, the person's role must allow at least one of these abilities. */
  can?: Permission[];
  /** Omit when used as a layout route: the nested routes are rendered instead. */
  children?: ReactNode;
}

/**
 * Sends signed-out visitors to /login and shows a "no access" message for the wrong role.
 * This only improves the experience: the API enforces the same rules on every request.
 */
export function RequireAuth({ roles, can: abilities, children }: Props) {
  const { user, loading, hasAnyRole, can, locked } = useAuth();
  const location = useLocation();

  if (loading) return <Spinner label="Restoring your session..." />;
  // Away for a while: nothing else is shown until the PIN is entered
  if (locked) return <LockScreen />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;

  // Roles that handle money or pastoral records must have a PIN before they carry on
  if (user.mustSetPin && !user.hasPin) return <SetPinScreen />;

  if ((roles && !hasAnyRole(...roles)) || (abilities && !can(...abilities))) {
    return (
      <div className="card narrow">
        <h1>No access</h1>
        <p className="muted">Your role does not allow you to open this page. Ask an administrator of your church if you need it.</p>
      </div>
    );
  }

  return children ? <>{children}</> : <Outlet />;
}
