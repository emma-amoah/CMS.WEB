import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { syncManager, type SyncStatus } from './sync';

interface SyncState {
  status: SyncStatus;
  pendingCount: number;
  lastError: string | null;
  retry: () => void;
}

const SyncStatusContext = createContext<SyncState | null>(null);

export function SyncStatusProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SyncState>({
    status: syncManager.status,
    pendingCount: syncManager.pendingCount,
    lastError: syncManager.lastError,
    retry: () => void syncManager.drain()
  });

  useEffect(
    () =>
      syncManager.subscribe(() =>
        setState((s) => ({ ...s, status: syncManager.status, pendingCount: syncManager.pendingCount, lastError: syncManager.lastError }))
      ),
    []
  );

  return <SyncStatusContext.Provider value={state}>{children}</SyncStatusContext.Provider>;
}

export function useSyncStatus(): SyncState {
  const ctx = useContext(SyncStatusContext);
  if (!ctx) throw new Error('useSyncStatus must be used within SyncStatusProvider');
  return ctx;
}
