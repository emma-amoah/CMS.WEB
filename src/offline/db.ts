import Dexie, { type EntityTable } from 'dexie';
import type { Member } from '../api/types';

/**
 * Local-first storage. Two kinds of table:
 *  - a read cache (`members`) refreshed whenever a server list/detail call succeeds, so the app has
 *    something to show while offline;
 *  - the `outbox`, one row per change made while offline (or just made locally-first), drained by
 *    SyncManager against the REAL existing API endpoints (there is no separate /sync/push yet — see
 *    sync.ts for why that's a deliberate, not missing, choice right now).
 *
 * This is a first slice: only Member create/update is wired end to end (see MemberFormPage). Extending
 * to another entity means adding a cache table for it and an OutboxOp variant in sync.ts — the pattern
 * does not change.
 */

export type OutboxOp =
  | { kind: 'member.create'; clientId: string; payload: object }
  | { kind: 'member.update'; memberId: string; payload: object; rowVersion: string };

export interface OutboxEntry {
  id?: number; // Dexie auto-increment primary key
  op: OutboxOp;
  createdAt: string;
  attempts: number;
  lastError?: string;
}

/** A member added while offline, not yet acknowledged by the server — shown separately from the real
 *  cache rather than faked into a full Member record (we don't know the real id, member number, or audit
 *  trail until the server answers). */
export interface PendingCreate {
  clientId: string; // generated locally; matches the outbox entry so the row disappears once synced
  input: object;
  createdAt: string;
}

class OfflineDb extends Dexie {
  members!: EntityTable<Member, 'id'>;
  pendingCreates!: EntityTable<PendingCreate, 'clientId'>;
  outbox!: EntityTable<OutboxEntry, 'id'>;

  constructor() {
    super('overseer-offline');
    this.version(1).stores({
      // Server-assigned GUID; refreshed from the real API whenever a list/detail call succeeds.
      members: 'id, lastName, membershipStatus',
      pendingCreates: 'clientId, createdAt',
      outbox: '++id, createdAt'
    });
  }
}

export const db = new OfflineDb();

/** Replace the local member cache with a fresh page from the server. Called after any successful GET. */
export async function cacheMembers(members: Member[]): Promise<void> {
  await db.members.bulkPut(members);
}

export async function cachedMember(id: string): Promise<Member | undefined> {
  return db.members.get(id);
}

const OWNER_KEY = 'overseer-offline-owner';

function storedOwner(): string | null {
  try {
    return localStorage.getItem(OWNER_KEY);
  } catch {
    return null;
  }
}

function storeOwner(userId: string | null) {
  try {
    if (userId) localStorage.setItem(OWNER_KEY, userId);
    else localStorage.removeItem(OWNER_KEY);
  } catch {
    // storage can be blocked; the data is then simply wiped on every sign-in, which is the safe side
  }
}

async function clearTables(): Promise<void> {
  await db.transaction('rw', db.members, db.pendingCreates, db.outbox, async () => {
    await Promise.all([db.members.clear(), db.pendingCreates.clear(), db.outbox.clear()]);
  });
}

/** Deletes everything kept on this device for offline use. Called on sign-out so the next person never sees it. */
export async function wipeOfflineData(): Promise<void> {
  await clearTables();
  storeOwner(null);
}

/**
 * Called when someone signs in or the session is restored. The offline data belongs to one account: if it was
 * left by a different account (or by an older version that did not record the owner), it is wiped before use,
 * so a shared phone or computer never shows or sends the previous person's records.
 * Returns true if it wiped anything.
 */
export async function claimOfflineData(userId: string): Promise<boolean> {
  if (storedOwner() === userId) return false;
  await clearTables();
  storeOwner(userId);
  return true;
}
