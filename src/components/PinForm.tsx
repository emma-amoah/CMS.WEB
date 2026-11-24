import { useState, type FormEvent } from 'react';
import { api } from '../api/client';
import type { User } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { ConfirmDialog } from './ConfirmDialog';
import { ErrorBanner, SuccessBanner } from './Feedback';
import { Field } from './Field';
import { PasswordInput } from './PasswordInput';
import { PinInput, checkNewPin } from './PinInput';

/** Set, change or remove the quick-unlock PIN. */
export function PinForm() {
  const { user, updateUser } = useAuth();
  const [password, setPassword] = useState('');
  const [pin, setPin] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<Error | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState(false);

  if (!user) return null;
  const has = user.hasPin;

  function reset() {
    setPassword('');
    setPin('');
    setConfirm('');
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setDone(null);

    if (has && !password) {
      setError(new Error('Enter your current password to change the PIN.'));
      return;
    }
    const problem = checkNewPin(pin, confirm);
    if (problem) {
      setError(new Error(problem));
      return;
    }

    setBusy(true);
    try {
      updateUser(await api.put<User>('/auth/pin', has ? { pin, password } : { pin }));
      setDone(has ? 'PIN changed.' : 'PIN set. The app will ask for it when you come back after being away.');
      reset();
    } catch (err) {
      setError(err as Error);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      updateUser(await api.del<User>('/auth/pin'));
      setDone('PIN removed. After being away you will be signed out and need your password.');
    } catch (err) {
      setError(err as Error);
    } finally {
      setBusy(false);
      setRemoving(false);
    }
  }

  const required = user.mustSetPin;

  return (
    <form className="card form narrow-form" onSubmit={submit} noValidate>
      <h2>{has ? 'Change PIN' : 'Set a PIN'}</h2>
      <p className="muted small">
        {has
          ? 'The app locks after 30 minutes away and asks for this PIN. Your password still keeps you signed in for 7 days.'
          : 'Set a 4-digit PIN. After 30 minutes away the app locks and asks for it, instead of letting anyone in.'}
        {required && ' Your role must have a PIN.'}
      </p>
      <SuccessBanner message={done} />
      <ErrorBanner error={error} />

      {has && (
        <Field label="Current password" htmlFor="pinPassword" required>
          <PasswordInput id="pinPassword" value={password} onChange={setPassword} autoComplete="current-password" show={false} />
        </Field>
      )}
      <Field label={has ? 'New PIN' : 'PIN'} htmlFor="settingsPin" required hint="4 digits">
        <PinInput id="settingsPin" label="PIN" value={pin} onChange={setPin} />
      </Field>
      <Field label="Confirm PIN" htmlFor="settingsPinConfirm" required>
        <PinInput id="settingsPinConfirm" label="Confirm PIN" value={confirm} onChange={setConfirm} />
      </Field>

      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? 'Saving...' : has ? 'Change PIN' : 'Set PIN'}
        </button>
        {has && !required && (
          <button type="button" className="btn btn-danger-outline" disabled={busy} onClick={() => setRemoving(true)}>
            Remove PIN
          </button>
        )}
      </div>

      <ConfirmDialog
        open={removing}
        title="Remove your PIN?"
        message="After being away you will be signed out and will need your password."
        confirmLabel="Remove PIN"
        busy={busy}
        onConfirm={remove}
        onCancel={() => setRemoving(false)}
      />
    </form>
  );
}
