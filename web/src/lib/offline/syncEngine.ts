import { apiFetch, ApiError, type SyncResponse } from '../api';
import { getLocalDb, type OutboxItem } from './db';

const LAST_SYNC_KEY = 'lastSyncedAt';

export async function getLastSyncedAt(): Promise<string | null> {
  const db = getLocalDb();
  if (!db) return null;
  const row = await db.syncMeta.get(LAST_SYNC_KEY);
  return row?.value ?? null;
}

export async function syncFromServer(forceFull = false): Promise<{
  ok: boolean;
  mode?: 'full' | 'delta';
  updatedDrivers?: number;
  updatedFares?: number;
  error?: string;
}> {
  const db = getLocalDb();
  if (!db) return { ok: false };

  try {
    const since = forceFull ? null : await getLastSyncedAt();
    const query = since ? `?since=${encodeURIComponent(since)}` : '';
    const data = await apiFetch<SyncResponse>(`/api/v1/sync${query}`);

    await db.transaction('rw', db.drivers, db.fares, db.syncMeta, async () => {
      if (data.mode === 'full') {
        await db.drivers.clear();
        await db.fares.clear();
      }

      if (data.deletedDriverIds.length > 0) {
        await db.drivers.bulkDelete(data.deletedDriverIds);
      }
      if (data.deletedFareIds.length > 0) {
        await db.fares.bulkDelete(data.deletedFareIds);
      }

      if (data.drivers.length > 0) {
        await db.drivers.bulkPut(data.drivers);
      }
      if (data.fares.length > 0) {
        await db.fares.bulkPut(data.fares);
      }

      await db.syncMeta.put({ key: LAST_SYNC_KEY, value: data.serverTime });
    });

    return {
      ok: true,
      mode: data.mode,
      updatedDrivers: data.drivers.length,
      updatedFares: data.fares.length,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'تعذر المزامنة مع الخادم',
    };
  }
}

export async function enqueueOutboxItem(
  item: Omit<OutboxItem, 'id' | 'createdAt' | 'attempts'>
): Promise<number | undefined> {
  const db = getLocalDb();
  if (!db) return undefined;
  return db.outbox.add({
    ...item,
    createdAt: new Date().toISOString(),
    attempts: 0,
  });
}

export async function flushOutbox(): Promise<{ sent: number; failed: number }> {
  const db = getLocalDb();
  if (!db) return { sent: 0, failed: 0 };

  const items = await db.outbox.orderBy('id').toArray();
  let sent = 0;
  let failed = 0;

  for (const item of items) {
    if (item.id === undefined) continue;
    try {
      await apiFetch(item.endpoint, {
        method: 'POST',
        body: JSON.stringify(item.payload),
      });
      await db.outbox.delete(item.id);
      sent++;
    } catch (err) {
      // Remove permanently rejected 4xx duplicates/validation errors so queue doesn't stall forever
      if (err instanceof ApiError && err.status >= 400 && err.status < 500 && err.status !== 429) {
        await db.outbox.delete(item.id);
      } else {
        await db.outbox.update(item.id, {
          attempts: item.attempts + 1,
          lastError: err instanceof Error ? err.message : 'خطأ شبكة',
        });
        failed++;
      }
    }
  }

  return { sent, failed };
}
