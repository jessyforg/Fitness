import type { Db } from './driver';
import { createSerialDb } from './serialDb';
import { openNodeDb } from './testing/nodeDriver';

describe('serialised database access', () => {
  test('work outside a transaction waits for it and is not rolled back with it', async () => {
    const db = openNodeDb();
    await db.exec('CREATE TABLE t (n INTEGER)');

    let releaseTx!: () => void;
    const txPaused = new Promise<void>((resolve) => (releaseTx = resolve));
    const tx = db.transaction(async (inner) => {
      await inner.run('INSERT INTO t VALUES (1)');
      await txPaused; // the transaction is open while other code runs
      throw new Error('roll back');
    });

    const outside = db.run('INSERT INTO t VALUES (2)');
    releaseTx();

    await expect(tx).rejects.toThrow('roll back');
    await outside;
    expect(await db.all('SELECT n FROM t')).toEqual([{ n: 2 }]);
  });

  test('operations run in the order they were requested', async () => {
    const db = openNodeDb();
    await db.exec('CREATE TABLE t (n INTEGER)');
    await Promise.all([
      db.transaction(async (tx) => {
        await tx.run('INSERT INTO t VALUES (1)');
        await tx.run('INSERT INTO t VALUES (2)');
      }),
      db.run('INSERT INTO t VALUES (3)'),
    ]);
    expect(await db.all('SELECT n FROM t ORDER BY rowid')).toEqual([{ n: 1 }, { n: 2 }, { n: 3 }]);
  });

  test('a failed operation does not block later ones', async () => {
    const db = openNodeDb();
    await expect(db.run('NOT SQL')).rejects.toThrow();
    await expect(db.get('SELECT 1 AS one')).resolves.toEqual({ one: 1 });
  });
});

test('a failing rollback does not hide the original error', async () => {
  // SQLite can roll back by itself (disk full, I/O error); the explicit ROLLBACK then fails.
  const db = createSerialDb({
    run: async () => ({ changes: 1 }),
    get: async () => null,
    all: async () => [],
    exec: async (sql) => {
      if (sql === 'ROLLBACK') throw new Error('cannot rollback - no transaction is active');
    },
  });
  await expect(
    db.transaction(async () => {
      throw new Error('database or disk is full');
    }),
  ).rejects.toThrow('database or disk is full');
});

test('a transaction handle stops working once its transaction has finished', async () => {
  const db = openNodeDb();
  await db.exec('CREATE TABLE t (n INTEGER)');
  let leaked: Db | undefined;
  await db.transaction(async (tx) => {
    leaked = tx;
    await tx.run('INSERT INTO t VALUES (1)');
  });
  await expect(leaked!.run('INSERT INTO t VALUES (2)')).rejects.toThrow(
    'Transaction already finished',
  );
  expect(await db.all('SELECT n FROM t')).toEqual([{ n: 1 }]);
});
