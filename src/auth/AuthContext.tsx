import { disablePush } from '../push';
import { syncManager } from '../offline/sync';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  api,
  applyAuth,
  clearPinRequired,
  clearSession,
  dropAccessToken,
  getRefreshToken,
  hasStoredSession,
  isPinRequired,
  refreshSession,
  setLockedHandler,
  setSessionExpiredHandler
} from '../api/client';
import type { AuthResponse, RoleName, User } from '../api/types';
import type { Permission } from './permissions';

interface AuthContextValue {
  user: User | null;
  /** true while the saved session is being restored after a page load */
  loading: boolean;
  login: (email: string, password: string, churchCode?: string) => Promise<void>;
  /** Returns false when the person chose to stay signed in because of changes that had not been sent yet. */
  logout: (options?: { askIfUnsent?: boolean }) => Promise<boolean>;
  hasAnyRole: (...roles: RoleName[]) => boolean;
  /** true when the person's role allows at least one of these abilities (what the API enforces on each request). */
  can: (...permissions: Permission[]) => boolean;
  /** true when the person was away and must enter their PIN to continue */
  locked: boolean;
  /** Continues the same session with the PIN. Throws ApiError when the PIN is wrong. */
  unlock: (pin: string) => Promise<void>;
  /** Drops the locked session so the person can sign in with their password instead. */
  leaveLock: (notice?: string) => void;
  /** A message for the sign-in page, for example why the PIN session ended. */
  notice: string | null;
  /** Replaces the signed-in user, for example after the PIN was set. */
  updateUser: (user: User) => void;
}

/** Idle time before the screen locks. The API uses the same figure (Pin:IdleMinutes) when the person is away. */
export const IDLE_LOCK_MINUTES = 30;
const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const;

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(hasStoredSession());
  const [locked, setLocked] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const lastActivity = useRef(Date.now());

  // Restore the session after a reload
  useEffect(() => {
    if (!hasStoredSession()) return;
    let cancelled = false;

    refreshSession().then(async (auth) => {
      if (auth) await syncManager.claim(auth.user.id).catch(() => undefined); // data left by another account is wiped
      if (cancelled) return;
      setUser(auth?.user ?? null);
      // Away for a while: the API kept the session and wants the PIN
      setLocked(!auth && isPinRequired());
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  // A request failed with 401 and the tokens could not be renewed: back to the login page
  useEffect(() => {
    setSessionExpiredHandler(() => setUser(null));
    setLockedHandler(() => setLocked(true));
    return () => {
      setSessionExpiredHandler(null);
      setLockedHandler(null);
    };
  }, []);

  // Lock after a stretch of no activity. Compares timestamps (not a long timer), so it also fires
  // when the computer slept or the tab was in the background for hours.
  const hasPin = !!user?.hasPin;
  useEffect(() => {
    if (!hasPin || locked) return;
    lastActivity.current = Date.now();

    const touch = () => {
      lastActivity.current = Date.now();
    };
    const check = () => {
      if (Date.now() - lastActivity.current < IDLE_LOCK_MINUTES * 60_000) return;
      const refreshToken = getRefreshToken();
      dropAccessToken();
      setLocked(true);
      if (refreshToken) api.post('/auth/lock', { refreshToken }, false).catch(() => undefined);
    };

    ACTIVITY_EVENTS.forEach((ev) => window.addEventListener(ev, touch, { passive: true }));
    const timer = window.setInterval(check, 15_000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') check();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      ACTIVITY_EVENTS.forEach((ev) => window.removeEventListener(ev, touch));
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [hasPin, locked]);

  const unlock = useCallback(async (pin: string) => {
    const refreshToken = getRefreshToken();
    if (!refreshToken) throw new Error('Your session has ended. Please sign in again.');
    const auth = await api.post<AuthResponse>('/auth/unlock', { refreshToken, pin }, false);
    await syncManager.claim(auth.user.id);
    applyAuth(auth);
    clearPinRequired();
    lastActivity.current = Date.now();
    setUser(auth.user);
    setLocked(false);
  }, []);

  const leaveLock = useCallback((message?: string) => {
    clearSession();
    setNotice(message ?? null);
    setLocked(false);
    setUser(null);
  }, []);

  const updateUser = useCallback((next: User) => setUser(next), []);

  const login = useCallback(async (email: string, password: string, churchCode?: string) => {
    const auth = await api.post<AuthResponse>('/auth/login', churchCode ? { email, password, churchCode } : { email, password }, false);
    await syncManager.claim(auth.user.id); // different account from last time: its offline data is wiped first
    applyAuth(auth);
    setNotice(null);
    setUser(auth.user);
  }, []);

  const logout = useCallback(async (options?: { askIfUnsent?: boolean }) => {
    // Changes made offline that have not reached the server would be lost with the wipe below: send them first, or ask.
    if (syncManager.pendingCount > 0) await syncManager.drain().catch(() => undefined);
    if (options?.askIfUnsent && syncManager.pendingCount > 0) {
      const n = syncManager.pendingCount;
      const ok = window.confirm(
        `${n} change${n === 1 ? ' has' : 's have'} not been sent yet. Signing out now will discard ${n === 1 ? 'it' : 'them'}. Sign out anyway?`
      );
      if (!ok) return false;
    }
    // Stop alerts on this device while the token still works, so the next person to use it does not get this person's alerts
    await disablePush().catch(() => undefined);
    const refreshToken = getRefreshToken();
    try {
      if (refreshToken) await api.post('/auth/logout', { refreshToken });
    } catch {
      // the token may already be invalid; signing out locally is enough
    }
    clearSession();
    await syncManager.reset().catch(() => undefined); // the next person on this device must not see this church's records
    setLocked(false);
    setUser(null);
    return true;
  }, []);

  const hasAnyRole = useCallback(
    (...roles: RoleName[]) => !!user && user.roles.some((r) => roles.includes(r)),
    [user]
  );

  const can = useCallback(
    (...permissions: Permission[]) => !!user?.permissions && permissions.some((p) => user.permissions!.includes(p)),
    [user]
  );

  const value = useMemo(
    () => ({ user, loading, login, logout, hasAnyRole, can, locked, unlock, leaveLock, updateUser, notice }),
    [user, loading, login, logout, hasAnyRole, can, locked, unlock, leaveLock, updateUser, notice]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
