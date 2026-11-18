import type { Db, SqlValue } from './driver';

/** The raw operations a SQLite binding must provide. */
export type SqlAdapter = {
  run(sql: string, params: SqlValue[]): Promise<{ changes: number }>;
  get<T>(sql: string, params: SqlValue[]): Promise<T | null>;
  all<T>(sql: string, params: SqlValue[]): Promise<T[]>;
  exec(sql: string): Promise<void>;
};

/**
 * Builds a Db over a single connection where every operation runs one at a time, in order.
 * A transaction holds the queue until it commits or rolls back, so unrelated work can never
 * land inside it (and be rolled back with it). Using one connection also keeps per-connection
 * settings such as `PRAGMA foreign_keys` in force inside transactions.
 */
export function createSerialDb(adapter: SqlAdapter): Db {
  let queue: Promise<unknown> = Promise.resolve();

  function enqueue<T>(task: () => Promise<T>): Promise<T> {
    const result = queue.then(task);
    queue = result.catch(() => undefined); // a failure must not block later operations
    return result;
  }

  // Operations on the transaction handle run directly: the transaction already holds the queue.
  const inTransaction: Db = {
    run: (sql, params = []) => adapter.run(sql, params),
    get: (sql, params = []) => adapter.get(sql, params),
    all: (sql, params = []) => adapter.all(sql, params),
    exec: (sql) => adapter.exec(sql),
    transaction: (fn) => fn(inTransaction),
  };

  return {
    run: (sql, params = []) => enqueue(() => adapter.run(sql, params)),
    get: (sql, params = []) => enqueue(() => adapter.get(sql, params)),
    all: (sql, params = []) => enqueue(() => adapter.all(sql, params)),
    exec: (sql) => enqueue(() => adapter.exec(sql)),
    transaction: (fn) =>
      enqueue(async () => {
        await adapter.exec('BEGIN IMMEDIATE');
        try {
          const result = await fn(inTransaction);
          await adapter.exec('COMMIT');
          return result;
        } catch (error) {
          try {
            await adapter.exec('ROLLBACK');
          } catch {
            // SQLite may already have rolled back by itself (e.g. disk full); keep the real error.
          }
          throw error;
        }
      }),
  };
}
