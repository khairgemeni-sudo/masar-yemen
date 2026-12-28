import Dexie, { type Table } from 'dexie';
import type { PublicDriver, PublicFare } from '../api';

export interface FavoriteRecord {
  driverId: string;
  addedAt: string;
}

export interface SyncMetaRecord {
  key: string;
  value: string;
}

export interface OutboxItem {
  id?: number;
  kind: 'submission' | 'report' | 'removal_request';
  endpoint: string;
  payload: Record<string, unknown>;
  createdAt: string;
  attempts: number;
  lastError?: string;
}

class MasarYemenDB extends Dexie {
  drivers!: Table<PublicDriver, string>;
  fares!: Table<PublicFare, string>;
  favorites!: Table<FavoriteRecord, string>;
  syncMeta!: Table<SyncMetaRecord, string>;
  outbox!: Table<OutboxItem, number>;

  constructor() {
    super('MasarYemenDB');
    this.version(1).stores({
      drivers: 'id, normalizedPhone, carrier, vehicleType, status, verifiedLevel, updatedAt',
      fares: 'id, fromGov, toGov, currencyType, isInternational, updatedAt',
      favorites: 'driverId, addedAt',
      syncMeta: 'key',
      outbox: '++id, kind, createdAt',
    });
  }
}

let dbInstance: MasarYemenDB | null = null;

/**
 * Browser-only IndexedDB accessor — safe against Next.js SSR.
 */
export function getLocalDb(): MasarYemenDB | null {
  if (typeof window === 'undefined') return null;
  if (!dbInstance) {
    dbInstance = new MasarYemenDB();
  }
  return dbInstance;
}
