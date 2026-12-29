import { useState, type FormEvent } from 'react';
import { api, ApiError } from '../api/client';
import type { User } from '../api/types';
import { AuthBrand } from '../branding/BrandLogo';
import { ErrorBanner } from '../components/Feedback';
import { PinInput, checkNewPin } from '../components/PinInput';
import { useAuth } from './AuthContext';

// Must match the text the API sends for a wrong PIN; anything else means the session is over.
const WRONG_PIN = 'That PIN is not correct.';

/** Shown instead of the app when the person was away. The same session carries on after the PIN. */
export function LockScreen() {
  const { user, unlock, leaveLock } = useAuth();
  const [pin, setPin] = useState('');
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(value: string) {
    setError(null);
    setBusy(true);
    try {
      await unlock(value);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401 && err.message !== WRONG_PIN) {
        // too many wrong PINs, or the session is no longer valid: the password is needed
        leaveLock(err.message);
        return;
      }
      setError(err instanceof ApiError && err.status === 401 ? new Error(WRONG_PIN) : (err as Error));
      setPin('');
      setBusy(false);
    }
  }

  function onChange(value: string) {
    setPin(value);
    if (value.length === 4 && !busy) void submit(value);
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (pin.length === 4 && !busy) void submit(pin);
  }

  return (
    <div className="login-wrap">
      <form className="card login-card lock-card" onSubmit={onSubmit}>
        <AuthBrand />
        <h2 className="lock-title">{user ? `Welcome back, ${user.fullName.split(' ')[0]}` : 'Welcome back'}</h2>
        <p className="muted center">You were away for a while. Enter your PIN to continue.</p>
        <ErrorBanner error={error} />
        <PinInput id="lock-pin" label="PIN" value={pin} onChange={onChange} autoFocus disabled={busy} />
        <button type="submit" className="btn btn-primary btn-block" disabled={busy || pin.length < 4}>
          {busy ? 'Checking...' : 'Unlock'}
        </button>
        <p className="center small">
          <button type="button" className="link-button" onClick={() => leaveLock()}>
            Forgot your PIN? Sign in with your password
          </button>
        </p>
      </form>
    </div>
  );
}

/** Shown to Admin, Pastor and Treasurer until they have chosen a PIN. */
export function SetPinScreen() {
  const { updateUser, logout } = useAuth();
  const [pin, setPin] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const problem = checkNewPin(pin, confirm);
    if (problem) {
      setError(new Error(problem));
      return;
    }
    setError(null);
    setBusy(true);
    try {
      updateUser(await api.put<User>('/auth/pin', { pin }));
    } catch (err) {
      setError(err as Error);
      setBusy(false);
    }
  }

  return (
    <div className="login-wrap">
      <form className="card login-card lock-card" onSubmit={submit}>
        <AuthBrand />
        <h2 className="lock-title">Choose a PIN</h2>
        <p className="muted center">
          When you step away, the app locks and asks for this PIN instead of your password. Your role needs one.
        </p>
        <ErrorBanner error={error} />
        <label className="lock-label" htmlFor="new-pin">New PIN (4 digits)</label>
        <PinInput id="new-pin" label="New PIN" value={pin} onChange={setPin} autoFocus />
        <label className="lock-label" htmlFor="confirm-pin">Type it again</label>
        <PinInput id="confirm-pin" label="Confirm PIN" value={confirm} onChange={setConfirm} />
        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? 'Saving...' : 'Save PIN'}
        </button>
        <p className="center small">
          <button type="button" className="link-button" onClick={() => void logout({ askIfUnsent: true })}>
            Sign out instead
          </button>
        </p>
      </form>
    </div>
  );
}
