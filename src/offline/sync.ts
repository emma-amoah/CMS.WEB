import { api, ApiError } from '../api/client';
import type { Member } from '../api/types';
import { claimOfflineData, db, wipeOfflineData, type OutboxEntry } from './db';

/**
 * Drains the outbox against the API endpoints that already exist (`POST /members`, `PUT /members/{id}`)
 * rather than a dedicated `/sync/push`. That endpoint doesn't exist yet, and queueing writes locally and
 * replaying them against the normal REST API when back online needs nothing new on the server — it's a
 * real, usable slice of "offline-first" today instead of one that waits on a sync API design (see the
 * handoff notes). A proper bulk /sync/push|pull pair is still worth building later for efficiency and
 * for entities beyond members, but isn't a precondition for this to work.
 *
 * A write made while online also goes through here (not called directly) — same code path, so there is
 * only one place that can go stale/conflict, not two.
 */

export type SyncStatus = 'offline' | 'idle' | 'syncing' | 'error';

type Listener = () => void;

class SyncManager {
  private listeners = new Set<Listener>();
  private draining = false;
  private _status: SyncStatus = navigator.onLine ? 'idle' : 'offline';
  private _pendingCount = 0;
  private _lastError: string | null = null;

  constructor() {
    window.addEventListener('online', () => this.onConnectivityChange(true));
    window.addEventListener('offline', () => this.onConnectivityChange(false));
    void this.refreshPendingCount();
  }

  get status(): SyncStatus {
    return this._status;
  }

  get pendingCount(): number {
    return this._pendingCount;
  }

  get lastError(): string | null {
    return this._lastError;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    for (const l of this.listeners) l();
  }

  private setStatus(status: SyncStatus, lastError: string | null = null) {
    this._status = status;
    this._lastError = lastError;
    this.notify();
  }

  private async refreshPendingCount() {
    this._pendingCount = await db.outbox.count();
    this.notify();
  }

  private onConnectivityChange(online: boolean) {
    if (!online) {
      this.setStatus('offline');
      return;
    }
    // `navigator.onLine` just means "has a network interface", not "can reach the API" — a real request
    // (the drain itself) is what actually confirms connectivity; this just triggers the attempt.
    this.setStatus('idle');
    void this.drain();
  }

  /** Sign-in or session restore: keep the local data only if it belongs to this account (see claimOfflineData). */
  async claim(userId: string): Promise<void> {
    if (await claimOfflineData(userId)) await this.refreshPendingCount();
  }

  /** Sign-out: forget everything kept for offline use on this device. */
  async reset(): Promise<void> {
    await wipeOfflineData();
    await this.refreshPendingCount();
  }

  /** Queue a new member. Returns the clientId so the caller can navigate to a "pending" placeholder page. */
  async enqueueCreate(input: object): Promise<string> {
    const clientId = crypto.randomUUID();
    await db.pendingCreates.put({ clientId, input, createdAt: new Date().toISOString() });
    await db.outbox.put({ op: { kind: 'member.create', clientId, payload: input }, createdAt: new Date().toISOString(), attempts: 0 });
    await this.refreshPendingCount();
    void this.drain();
    return clientId;
  }

  /** Queue an update to an already-synced member. Updates the local cache immediately so the UI reflects it. */
  async enqueueUpdate(memberId: string, input: object, rowVersion: string): Promise<void> {
    const cached = await db.members.get(memberId);
    if (cached) await db.members.put({ ...cached, ...input, rowVersion } as Member);
    await db.outbox.put({
      op: { kind: 'member.update', memberId, payload: input, rowVersion },
      createdAt: new Date().toISOString(),
      attempts: 0
    });
    await this.refreshPendingCount();
    void this.drain();
  }

  /** Process the outbox in order. Safe to call repeatedly — it no-ops while already running or offline. */
  async drain(): Promise<void> {
    if (this.draining || !navigator.onLine) return;
    this.draining = true;
    this.setStatus('syncing');
    try {
      const entries = await db.outbox.orderBy('createdAt').toArray();
      for (const entry of entries) {
        const ok = await this.processOne(entry);
        if (!ok) {
          // Stop at the first failure rather than reordering writes to the same entity out of sequence.
          this.setStatus('error', entry.lastError ?? 'Sync failed.');
          return;
        }
        await db.outbox.delete(entry.id!);
      }
      await this.refreshPendingCount();
      this.setStatus('idle');
    } finally {
      this.draining = false;
    }
  }

  private async processOne(entry: OutboxEntry): Promise<boolean> {
    try {
      if (entry.op.kind === 'member.create') {
        const created = await api.post<Member>('/members', entry.op.payload);
        await db.members.put(created);
        await db.pendingCreates.delete(entry.op.clientId);
      } else {
        const saved = await api.put<Member>(`/members/${entry.op.memberId}`, { ...entry.op.payload, rowVersion: entry.op.rowVersion });
        await db.members.put(saved);
      }
      return true;
    } catch (err) {
      // A 409 means someone else changed this member first (or it was already saved by an earlier,
      // not-yet-cleared attempt). Automatically retrying with the same stale rowVersion would only
      // fail again, and silently overwriting their change would lose it — this needs a person to look
      // at it, so it's surfaced as a sync error with a pending count, not swallowed or retried forever.
      const message =
        err instanceof ApiError
          ? err.status === 409
            ? 'Someone else changed this member first. Open it to see the latest version before retrying.'
            : err.message
          : 'Could not reach the server.';
      entry.attempts += 1;
      entry.lastError = message;
      await db.outbox.put(entry);
      return false;
    }
  }
}

export const syncManager = new SyncManager();
