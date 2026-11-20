import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  api,
  applyAuth,
  clearSession,
  getRefreshToken,
  hasStoredSession,
  refreshSession,
  setSessionExpiredHandler
} from '../api/client';
import type { AuthResponse, RoleName, User } from '../api/types';

interface AuthContextValue {
  user: User | null;
  /** true while the saved session is being restored after a page load */
  loading: boolean;
  login: (email: string, password: string, churchCode?: string) => Promise<void>;
  logout: () => Promise<void>;
  hasAnyRole: (...roles: RoleName[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(hasStoredSession());

  // Restore the session after a reload
  useEffect(() => {
    if (!hasStoredSession()) return;
    let cancelled = false;

    refreshSession().then((auth) => {
      if (cancelled) return;
      setUser(auth?.user ?? null);
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  // A request failed with 401 and the tokens could not be renewed: back to the login page
  useEffect(() => {
    setSessionExpiredHandler(() => setUser(null));
    return () => setSessionExpiredHandler(null);
  }, []);

  const login = useCallback(async (email: string, password: string, churchCode?: string) => {
    const auth = await api.post<AuthResponse>('/auth/login', churchCode ? { email, password, churchCode } : { email, password }, false);
    applyAuth(auth);
    setUser(auth.user);
  }, []);

  const logout = useCallback(async () => {
    const refreshToken = getRefreshToken();
    try {
      if (refreshToken) await api.post('/auth/logout', { refreshToken });
    } catch {
      // the token may already be invalid; signing out locally is enough
    }
    clearSession();
    setUser(null);
  }, []);

  const hasAnyRole = useCallback(
    (...roles: RoleName[]) => !!user && user.roles.some((r) => roles.includes(r)),
    [user]
  );

  const value = useMemo(
    () => ({ user, loading, login, logout, hasAnyRole }),
    [user, loading, login, logout, hasAnyRole]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
