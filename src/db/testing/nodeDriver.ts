// Test-only driver. node:sqlite cannot be bundled by Metro: never import this from app code.
import { DatabaseSync } from 'node:sqlite';

import type { Db, SqlValue } from '../driver';

export type NodeDb = Db & { close(): void };

/** Opens a node:sqlite database (in memory by default) behind the app's Db interface. */
export function openNodeDb(path = ':memory:'): NodeDb {
  const sqlite = new DatabaseSync(path);
  sqlite.exec('PRAGMA foreign_keys = ON');
  let depth = 0;

  const db: NodeDb = {
    async run(sql, params: SqlValue[] = []) {
      const result = sqlite.prepare(sql).run(...params);
      return { changes: Number(result.changes) };
    },
    async get<T>(sql: string, params: SqlValue[] = []) {
      const row = sqlite.prepare(sql).get(...params);
      return row ? ({ ...row } as T) : null;
    },
    async all<T>(sql: string, params: SqlValue[] = []) {
      return sqlite
        .prepare(sql)
        .all(...params)
        .map((row) => ({ ...row }) as T);
    },
    async exec(sql) {
      sqlite.exec(sql);
    },
    async transaction(fn) {
      if (depth > 0) return fn(db);
      sqlite.exec('BEGIN IMMEDIATE');
      depth++;
      try {
        const result = await fn(db);
        sqlite.exec('COMMIT');
        return result;
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      } finally {
        depth--;
      }
    },
    close() {
      sqlite.close();
    },
  };
  return db;
}
