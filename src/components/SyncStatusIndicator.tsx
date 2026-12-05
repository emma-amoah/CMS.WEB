import { useSyncStatus } from '../offline/SyncContext';

/**
 * Online/offline/syncing pill for the top bar (handoff doc section 4.3). Only ever shows something
 * when there's something to say: fully synced and online, it renders nothing, same as the bell does
 * when there are no notifications.
 */
export function SyncStatusIndicator() {
  const { status, pendingCount, lastError, retry } = useSyncStatus();

  if (status === 'idle' && pendingCount === 0) return null;

  if (status === 'offline') {
    return (
      <span className="sync-pill sync-pill-offline" title="Changes are saved on this device and will send once you're back online.">
        <span className="sync-dot" />
        Offline{pendingCount > 0 ? ` · ${pendingCount} pending` : ''}
      </span>
    );
  }

  if (status === 'syncing') {
    return (
      <span className="sync-pill sync-pill-syncing">
        <span className="sync-spinner" aria-hidden="true" />
        Syncing…
      </span>
    );
  }

  if (status === 'error') {
    return (
      <button type="button" className="sync-pill sync-pill-error" onClick={retry} title={lastError ?? 'Sync failed'}>
        <span className="sync-dot" />
        Sync error · retry
      </button>
    );
  }

  // idle, but with a pending count (connectivity flickered between the write and the next poll)
  return (
    <span className="sync-pill sync-pill-pending">
      <span className="sync-dot" />
      {pendingCount} pending
    </span>
  );
}
