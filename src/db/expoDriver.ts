import { openDatabaseAsync } from 'expo-sqlite';

import type { Db } from './driver';
import { createSerialDb } from './serialDb';

let opening: Promise<Db> | null = null;

/**
 * Opens the app database on the device, once. Later calls (provider retries, Fast Refresh
 * remounts) share the same Db and therefore the same queue: two queues on one native
 * connection could interleave their transactions. A failed open is not cached.
 *
 * One connection is used for everything (see createSerialDb); expo-sqlite's exclusive
 * transactions would open a second connection on which foreign keys are not enforced.
 */
export function openExpoDb(name = 'fittrack.db'): Promise<Db> {
  if (!opening) {
    opening = openConnection(name).catch((error: unknown) => {
      opening = null;
      throw error;
    });
  }
  return opening;
}

/** Test seam: forget the cached connection. */
export function resetExpoDbForTests(): void {
  opening = null;
}

async function openConnection(name: string): Promise<Db> {
  const sqlite = await openDatabaseAsync(name);
  await sqlite.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

  return createSerialDb({
    async run(sql, params) {
      const result = await sqlite.runAsync(sql, params);
      return { changes: result.changes };
    },
    get: (sql, params) => sqlite.getFirstAsync(sql, params),
    all: (sql, params) => sqlite.getAllAsync(sql, params),
    exec: (sql) => sqlite.execAsync(sql),
  });
}
