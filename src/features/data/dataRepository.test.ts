import { migrate } from '@/db/migrate';
import { migrations } from '@/db/migrations';
import { createTestDb } from '@/db/testing/createTestDb';
import { addMeasurement } from '@/features/body/bodyRepository';
import { createGoal } from '@/features/goals/goalRepository';
import { scheduleRoutine, startScheduled } from '@/features/plans/scheduleRepository';
import { setPreferences } from '@/features/profile/preferencesRepository';
import {
  addSessionExercise,
  getSessionDetail,
  setCompleted,
  updateCardio,
  updateSessionFields,
  updateSet,
} from '@/features/sessions/sessionDetailRepository';
import { finishSession, startSession } from '@/features/sessions/sessionRepository';
import { createCustomExercise } from '@/features/catalog/catalogRepository';

import {
  bodyCsv,
  checkBackupText,
  exportBackup,
  resetAllData,
  restoreBackup,
  RestoreError,
  sessionsCsv,
  setsCsv,
} from './dataRepository';

type Db = Awaited<ReturnType<typeof createTestDb>>;
const at = (date: string) => Date.parse(`${date}T08:00:00Z`);

/** A database with a bit of everything a user creates. */
async function populated(db?: Db): Promise<Db> {
  db ??= await createTestDb();
  await setPreferences(db, { weightUnit: 'lb', distanceUnit: 'mi' }, 1);
  const s = await startSession(db, {
    activityTypeId: 'builtin:activity:weight-training',
    now: at('2026-11-02'),
    offsetMinutes: 0,
  });
  await addSessionExercise(db, s.id, 'builtin:exercise:barbell-bench-press');
  const [set] = (await getSessionDetail(db, s.id))!.exercises[0]!.sets;
  await updateSet(db, set!.id, { weightG: 60_000, reps: 5 });
  await setCompleted(db, set!.id, at('2026-11-02') + 60_000);
  await updateSessionFields(db, s.id, { notes: 'Felt "good", strong\nnext time 62.5' });
  await finishSession(db, s.id, at('2026-11-02') + 1_800_000);
  const run = await startSession(db, {
    activityTypeId: 'builtin:activity:running',
    now: at('2026-11-03'),
    offsetMinutes: 0,
  });
  await updateCardio(db, run.id, { distanceM: 5000 });
  await finishSession(db, run.id, at('2026-11-03') + 1_500_000);
  const plan = await scheduleRoutine(db, 'builtin:routine:mobility-flow', '2026-11-04');
  const planned = await startScheduled(db, plan, at('2026-11-04'));
  await finishSession(db, planned.id, at('2026-11-04') + 600_000);
  await addMeasurement(db, { metric: 'weight', value: 80_000, localDate: '2026-11-01' }, 1);
  await createGoal(db, { kind: 'weekly_sessions', targetValue: 3, startDate: '2026-11-01' }, 1);
  await createCustomExercise(
    db,
    {
      name: 'Cable fly',
      categoryId: 'builtin:category:strength',
      equipment: 'cable',
      measure: 'reps_weight',
      primaryMuscles: ['chest'],
      secondaryMuscles: [],
    },
    1,
  );
  return db;
}

async function dump(db: Db) {
  const backup = await exportBackup(db, 0);
  return backup.tables;
}

describe('backup and restore', () => {
  test('backup then restore on an empty install reproduces every table exactly', async () => {
    const source = await populated();
    const backup = await exportBackup(source, at('2026-11-05'));
    const text = JSON.stringify(backup);

    const target = await createTestDb();
    const check = await checkBackupText(target, text);
    expect(check.ok).toBe(true);
    if (!check.ok) return;
    await restoreBackup(target, check.backup);
    expect(await dump(target)).toEqual(await dump(source));
  });

  test('a file that is not a backup is refused and nothing changes', async () => {
    const db = await populated();
    const before = await dump(db);
    for (const text of ['hello', '{"app":"fittrack","format":1,"schemaVersion":1}']) {
      const check = await checkBackupText(db, text);
      expect(check.ok).toBe(false);
    }
    expect(await dump(db)).toEqual(before);
  });

  test('a backup that passes the check but breaks a constraint rolls back completely', async () => {
    const db = await populated();
    const before = await dump(db);
    const backup = await exportBackup(db, 1);
    backup.tables.sessions = [
      ...backup.tables.sessions!,
      { ...backup.tables.sessions![0]!, id: 'broken', activity_type_id: 'no-such-activity' },
    ];
    const check = await checkBackupText(db, JSON.stringify(backup));
    expect(check.ok).toBe(true);
    if (!check.ok) return;
    await expect(restoreBackup(db, check.backup)).rejects.toThrow(RestoreError);
    await expect(restoreBackup(db, check.backup)).rejects.toThrow(/nothing was changed/);
    expect(await dump(db)).toEqual(before);
  });

  test('restoring over an in-progress session replaces it with the backup', async () => {
    const source = await populated();
    const backup = await exportBackup(source, 1);
    const db = await createTestDb();
    await startSession(db, { activityTypeId: 'builtin:activity:yoga', now: at('2026-11-10') });
    await restoreBackup(db, backup);
    expect(await dump(db)).toEqual(await dump(source));
  });
});

describe('backups from an older version', () => {
  /**
   * A database as the first version with backups (schema 7) left it: filled by today's code
   * (which needs today's columns), then stripped back to version 7's tables and columns.
   * Each migration after 7 that adds a table or column undoes it here.
   */
  async function version7(): Promise<Db> {
    const db = await populated();
    await db.exec(`
      DROP TABLE app_settings;
      DROP TABLE progress_photos;
      ALTER TABLE session_exercises DROP COLUMN superset_next;
      ALTER TABLE routine_items DROP COLUMN superset_next;
      DROP INDEX IF EXISTS sessions_status_started;
      PRAGMA user_version = 7;
    `);
    return db;
  }

  test('restore and then get the newer migrations, like the phone that made them', async () => {
    const source = await version7();
    const backup = await exportBackup(source, 1);
    expect(backup.schemaVersion).toBe(7);
    const db = await createTestDb();
    const check = await checkBackupText(db, JSON.stringify(backup));
    expect(check.ok).toBe(true);
    if (!check.ok) return;
    await restoreBackup(db, check.backup);

    expect(await db.get('PRAGMA user_version')).toEqual({ user_version: migrations.length });
    // Same rows as the old database after it is upgraded in place.
    await migrate(source, migrations);
    expect(await dump(db)).toEqual(await dump(source));
    const indexes = await db.all<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'index' AND name = 'sessions_status_started'",
    );
    expect(indexes).toHaveLength(1);
  });

  test('an old backup with a table that version never had rolls back', async () => {
    const backup = await exportBackup(await version7(), 1);
    backup.tables.not_a_table = [{ id: 'x' }];
    const db = await populated();
    const before = await dump(db);
    await expect(restoreBackup(db, backup)).rejects.toThrow(/nothing was changed/);
    expect(await dump(db)).toEqual(before);
    expect(await db.get('PRAGMA user_version')).toEqual({ user_version: migrations.length });
  });
});

describe('reset', () => {
  test('reset gives a fresh install: no user data, built-ins back', async () => {
    const db = await populated();
    await resetAllData(db);
    const fresh = await createTestDb();
    expect(await dump(db)).toEqual(await dump(fresh));
  });
});

describe('csv exports', () => {
  test('sessions in the chosen units, with notes escaped', async () => {
    const db = await populated();
    const csv = await sessionsCsv(db, { weight: 'lb', distance: 'mi' });
    const lines = csv.replace('\uFEFF', '').split('\r\n');
    expect(lines[0]).toBe(
      'date,start_time,title,activity,category,duration_min,distance_mi,intensity,completed_sets,volume_lb,notes',
    );
    expect(lines[1]).toMatch(
      /^2026-11-02,\d\d:\d\d,Weight training,Weight training,Strength training,30,,,1,661.4,"Felt ""good"", strong\nnext time 62.5"$/,
    );
    expect(lines.find((l) => l.startsWith('2026-11-03'))).toContain(',3.107,');
  });

  test('sets and body measurements', async () => {
    const db = await populated();
    const sets = await setsCsv(db, { weight: 'kg', distance: 'km' });
    expect(sets).toContain(
      '2026-11-02,Weight training,Barbell bench press,1,normal,external,60,5,,,yes',
    );
    const body = await bodyCsv(db, { weight: 'kg', distance: 'km' });
    expect(body).toContain('2026-11-01,Body weight,80,kg,');
  });
});
