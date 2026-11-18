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

  /**
   * A handle for one transaction. Its operations run directly (the transaction already holds
   * the queue) and fail once the transaction has ended, so a leaked or un-awaited `tx` can
   * never write outside its transaction.
   */
  function transactionHandle(): { tx: Db; end: () => void } {
    let active = true;
    const guard = <T>(op: () => Promise<T>): Promise<T> =>
      active ? op() : Promise.reject(new Error('Transaction already finished'));
    const tx: Db = {
      run: (sql, params = []) => guard(() => adapter.run(sql, params)),
      get: (sql, params = []) => guard(() => adapter.get(sql, params)),
      all: (sql, params = []) => guard(() => adapter.all(sql, params)),
      exec: (sql) => guard(() => adapter.exec(sql)),
      transaction: (fn) => guard(() => fn(tx)),
    };
    return { tx, end: () => (active = false) };
  }

  return {
    run: (sql, params = []) => enqueue(() => adapter.run(sql, params)),
    get: (sql, params = []) => enqueue(() => adapter.get(sql, params)),
    all: (sql, params = []) => enqueue(() => adapter.all(sql, params)),
    exec: (sql) => enqueue(() => adapter.exec(sql)),
    transaction: (fn) =>
      enqueue(async () => {
        await adapter.exec('BEGIN IMMEDIATE');
        const { tx, end } = transactionHandle();
        try {
          const result = await fn(tx);
          end();
          await adapter.exec('COMMIT');
          return result;
        } catch (error) {
          end();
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
