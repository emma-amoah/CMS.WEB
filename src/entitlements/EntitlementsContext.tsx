import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from '../api/client';
import type { Entitlements } from '../api/platformTypes';
import { useAuth } from '../auth/AuthContext';

interface EntitlementsValue {
  /** null while loading, or for the platform administrator (nothing is restricted there) */
  ent: Entitlements | null;
  reload: () => void;
}

const EntitlementsContext = createContext<EntitlementsValue>({ ent: null, reload: () => {} });

/** What the church's plan allows, so screens can explain a limit before the person runs into it. */
export function EntitlementsProvider({ children }: { children: ReactNode }) {
  const { user, hasAnyRole } = useAuth();
  const [ent, setEnt] = useState<Entitlements | null>(null);
  const [tick, setTick] = useState(0);
  const isChurchUser = !!user && !hasAnyRole('SuperAdmin');

  useEffect(() => {
    if (!isChurchUser) {
      setEnt(null);
      return;
    }
    let cancelled = false;
    api
      .get<Entitlements>('/entitlements')
      .then((e) => !cancelled && setEnt(e))
      // an API without plans yet: nothing is restricted
      .catch(() => !cancelled && setEnt(null));
    return () => {
      cancelled = true;
    };
  }, [isChurchUser, user?.id, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  const value = useMemo(() => ({ ent, reload }), [ent, reload]);
  return <EntitlementsContext.Provider value={value}>{children}</EntitlementsContext.Provider>;
}

export function useEntitlements(): EntitlementsValue {
  return useContext(EntitlementsContext);
}
