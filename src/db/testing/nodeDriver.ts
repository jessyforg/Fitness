// Test-only driver. node:sqlite cannot be bundled by Metro: never import this from app code.
import { DatabaseSync } from 'node:sqlite';

import type { Db } from '../driver';
import { createSerialDb } from '../serialDb';

export type NodeDb = Db & { close(): void };

/**
 * Opens a node:sqlite database (in memory by default) behind the app's Db interface.
 * It shares the app driver's queueing and transaction logic (createSerialDb).
 */
export function openNodeDb(path = ':memory:'): NodeDb {
  const sqlite = new DatabaseSync(path);
  sqlite.exec('PRAGMA foreign_keys = ON');

  const db = createSerialDb({
    async run(sql, params) {
      const result = sqlite.prepare(sql).run(...params);
      return { changes: Number(result.changes) };
    },
    async get<T>(sql: string, params: (string | number | null)[]) {
      const row = sqlite.prepare(sql).get(...params);
      return row ? ({ ...row } as T) : null;
    },
    async all<T>(sql: string, params: (string | number | null)[]) {
      return sqlite
        .prepare(sql)
        .all(...params)
        .map((row) => ({ ...row }) as T);
    },
    async exec(sql) {
      sqlite.exec(sql);
    },
  });

  return { ...db, close: () => sqlite.close() };
}
