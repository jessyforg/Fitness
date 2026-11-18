import { openDatabaseAsync } from 'expo-sqlite';

import type { Db } from './driver';
import { createSerialDb } from './serialDb';

/**
 * Opens the app database on the device. One connection is used for everything (see
 * createSerialDb); expo-sqlite's exclusive transactions would open a second connection on
 * which foreign keys are not enforced.
 */
export async function openExpoDb(name = 'fittrack.db'): Promise<Db> {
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
