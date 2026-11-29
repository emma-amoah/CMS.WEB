import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { ConfirmDialog } from './ConfirmDialog';
import { Icon } from './Icons';

export function SignOutCard() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function signOut() {
    setBusy(true);
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="signout-pill">
      <button type="button" className="btn btn-danger-outline btn-pill with-icon" onClick={() => setOpen(true)}>
        <Icon name="logout" />
        Log out
      </button>
      <ConfirmDialog
        open={open}
        title="Sign out?"
        message="You will need to sign in again to continue."
        confirmLabel="Sign out"
        busy={busy}
        onConfirm={signOut}
        onCancel={() => setOpen(false)}
      />
    </div>
  );
}
