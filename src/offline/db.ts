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
