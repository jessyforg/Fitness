import type { Migration } from './driver';
import { migrate } from './migrate';
import { openNodeDb } from './testing/nodeDriver';

async function userVersion(db: ReturnType<typeof openNodeDb>) {
  return (await db.get<{ user_version: number }>('PRAGMA user_version'))?.user_version;
}

const createA: Migration = {
  version: 1,
  name: 'create a',
  up: (db) => db.exec('CREATE TABLE a (id TEXT PRIMARY KEY)'),
};
const createB: Migration = {
  version: 2,
  name: 'create b',
  up: (db) => db.exec('CREATE TABLE b (id TEXT PRIMARY KEY)'),
};

describe('migrate', () => {
  test('applies pending migrations in order and returns the final version', async () => {
    const db = openNodeDb();
    expect(await migrate(db, [createA, createB])).toBe(2);
    expect(await userVersion(db)).toBe(2);
    expect(
      await db.all('SELECT name FROM sqlite_master WHERE type = ? ORDER BY name', ['table']),
    ).toEqual([{ name: 'a' }, { name: 'b' }]);
  });

  test('only applies migrations newer than the current version', async () => {
    const db = openNodeDb();
    await migrate(db, [createA]);
    const up = jest.fn(createB.up);
    expect(await migrate(db, [createA, { ...createB, up }])).toBe(2);
    expect(up).toHaveBeenCalledTimes(1);
  });

  test('a second run is a no-op', async () => {
    const db = openNodeDb();
    await migrate(db, [createA, createB]);
    expect(await migrate(db, [createA, createB])).toBe(2);
  });

  test('a failing migration rolls back its changes and keeps the previous version', async () => {
    const db = openNodeDb();
    const broken: Migration = {
      version: 2,
      name: 'broken',
      up: async (tx) => {
        await tx.exec('CREATE TABLE half_done (id TEXT)');
        await tx.exec('THIS IS NOT SQL');
      },
    };
    await expect(migrate(db, [createA, broken])).rejects.toThrow();
    expect(await userVersion(db)).toBe(1);
    expect(await db.get("SELECT name FROM sqlite_master WHERE name = 'half_done'")).toBeNull();
  });

  test('rejects versions that are not 1, 2, 3, …', async () => {
    const db = openNodeDb();
    await expect(migrate(db, [createB])).rejects.toThrow(/version/i);
    await expect(migrate(db, [createA, { ...createB, version: 3 }])).rejects.toThrow(/version/i);
  });

  test('refuses to run against a database newer than the app', async () => {
    const db = openNodeDb();
    await migrate(db, [createA, createB]);
    await expect(migrate(db, [createA])).rejects.toThrow(/newer/i);
  });
});

describe('node driver', () => {
  test('enforces foreign keys', async () => {
    const db = openNodeDb();
    await db.exec(
      'CREATE TABLE p (id TEXT PRIMARY KEY); CREATE TABLE c (id TEXT PRIMARY KEY, p_id TEXT NOT NULL REFERENCES p(id));',
    );
    await expect(db.run('INSERT INTO c VALUES (?, ?)', ['c1', 'missing'])).rejects.toThrow();
  });

  test('transaction commits on success and rolls back on error', async () => {
    const db = openNodeDb();
    await db.exec('CREATE TABLE t (n INTEGER)');
    await db.transaction(async (tx) => {
      await tx.run('INSERT INTO t VALUES (1)');
    });
    await expect(
      db.transaction(async (tx) => {
        await tx.run('INSERT INTO t VALUES (2)');
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    expect(await db.all('SELECT n FROM t')).toEqual([{ n: 1 }]);
  });

  test('nested transactions join the outer one', async () => {
    const db = openNodeDb();
    await db.exec('CREATE TABLE t (n INTEGER)');
    await expect(
      db.transaction(async (tx) => {
        await tx.transaction(async (inner) => {
          await inner.run('INSERT INTO t VALUES (1)');
        });
        throw new Error('outer fails');
      }),
    ).rejects.toThrow('outer fails');
    expect(await db.all('SELECT n FROM t')).toEqual([]);
  });

  test('returns plain row objects and reports changes', async () => {
    const db = openNodeDb();
    await db.exec('CREATE TABLE t (n INTEGER)');
    expect(await db.run('INSERT INTO t VALUES (?), (?)', [1, 2])).toEqual({ changes: 2 });
    const row = await db.get<{ n: number }>('SELECT n FROM t WHERE n = ?', [2]);
    expect(Object.getPrototypeOf(row)).toBe(Object.prototype);
    expect(await db.get('SELECT n FROM t WHERE n = 99')).toBeNull();
  });
});
