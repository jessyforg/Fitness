import type { Db, Migration } from './driver';

async function currentVersion(db: Db): Promise<number> {
  const row = await db.get<{ user_version: number }>('PRAGMA user_version');
  return row?.user_version ?? 0;
}

/**
 * Brings the database up to the newest migration. Each migration and its version bump
 * commit together, so a failure leaves the database at the previous version, unchanged.
 */
export async function migrate(db: Db, migrations: Migration[]): Promise<number> {
  migrations.forEach((m, index) => {
    if (m.version !== index + 1) {
      throw new Error(`Migration "${m.name}" has version ${m.version}; expected ${index + 1}`);
    }
  });

  const latest = migrations.length;
  const current = await currentVersion(db);
  if (current > latest) {
    throw new Error(
      `Database version ${current} is newer than this app supports (${latest}). Update the app.`,
    );
  }

  for (const migration of migrations.slice(current)) {
    await db.transaction(async (tx) => {
      await migration.up(tx);
      await tx.exec(`PRAGMA user_version = ${migration.version}`);
    });
  }
  return latest;
}
