import { createTestDb } from './testing/createTestDb';

const EXPECTED_TABLES = [
  'activity_categories',
  'activity_types',
  'app_settings',
  'body_measurements',
  'cardio_details',
  'exercise_muscles',
  'exercises',
  'goals',
  'interval_details',
  'metric_definitions',
  'personal_records',
  'profile_preferences',
  'program_days',
  'programs',
  'progress_photos',
  'routine_items',
  'routines',
  'scheduled_activities',
  'session_exercises',
  'session_metrics',
  'session_sets',
  'sessions',
  'user_profile',
];

async function setup() {
  const db = await createTestDb();
  await db.run(
    "INSERT INTO activity_categories (id, key, name, sort_order, tracking_mode, is_builtin) VALUES ('cat', 'test_cat', 'Test', 99, 'strength', 0)",
  );
  await db.run(
    "INSERT INTO activity_types (id, category_id, name, supports_distance, is_builtin) VALUES ('type', 'cat', 'Test type', 0, 0)",
  );
  return db;
}

function insertSession(
  db: Awaited<ReturnType<typeof setup>>,
  overrides: Partial<Record<string, string | number | null>> = {},
) {
  const row = {
    id: 's1',
    activity_type_id: 'type',
    status: 'in_progress',
    title: 'Test',
    started_at: 1,
    local_date: '2026-11-17',
    duration_s: null,
    created_at: 1,
    updated_at: 1,
    ...overrides,
  };
  const keys = Object.keys(row);
  return db.run(
    `INSERT INTO sessions (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`,
    Object.values(row) as (string | number | null)[],
  );
}

describe('initial schema', () => {
  test('creates every documented table', async () => {
    const db = await createTestDb();
    const rows = await db.all<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
    );
    expect(rows.map((r) => r.name)).toEqual(EXPECTED_TABLES);
  });

  test('foreign keys are enforced', async () => {
    const db = await setup();
    expect(await db.get('PRAGMA foreign_keys')).toEqual({ foreign_keys: 1 });
    await expect(insertSession(db, { activity_type_id: 'missing' })).rejects.toThrow(/FOREIGN KEY/);
  });

  test('rejects an unknown session status', async () => {
    const db = await setup();
    await expect(insertSession(db, { status: 'paused' })).rejects.toThrow(/CHECK/);
  });

  test('rejects a negative duration', async () => {
    const db = await setup();
    await expect(insertSession(db, { duration_s: -5 })).rejects.toThrow(/CHECK/);
  });

  test('rejects a malformed local date', async () => {
    const db = await setup();
    await expect(insertSession(db, { local_date: '17/11/2026' })).rejects.toThrow(/CHECK/);
  });

  test('allows only one in-progress session', async () => {
    const db = await setup();
    await insertSession(db);
    await expect(insertSession(db, { id: 's2' })).rejects.toThrow(/UNIQUE/);
    await insertSession(db, { id: 's3', status: 'completed' });
    await insertSession(db, { id: 's4', status: 'completed' });
  });

  test('an exercise used in a session cannot be deleted', async () => {
    const db = await setup();
    await insertSession(db);
    await db.run(
      "INSERT INTO exercises (id, category_id, name, equipment, measure, is_builtin, created_at, updated_at) VALUES ('ex', 'cat', 'Ex', 'barbell', 'reps_weight', 0, 1, 1)",
    );
    await db.run(
      "INSERT INTO session_exercises (id, session_id, exercise_id, position, exercise_name) VALUES ('se', 's1', 'ex', 0, 'Ex')",
    );
    await expect(db.run("DELETE FROM exercises WHERE id = 'ex'")).rejects.toThrow(/FOREIGN KEY/);
  });

  test('deleting a session removes its exercises and sets', async () => {
    const db = await setup();
    await insertSession(db);
    await db.run(
      "INSERT INTO exercises (id, category_id, name, equipment, measure, is_builtin, created_at, updated_at) VALUES ('ex', 'cat', 'Ex', 'barbell', 'reps_weight', 0, 1, 1)",
    );
    await db.run(
      "INSERT INTO session_exercises (id, session_id, exercise_id, position, exercise_name) VALUES ('se', 's1', 'ex', 0, 'Ex')",
    );
    await db.run(
      "INSERT INTO session_sets (id, session_exercise_id, position, set_kind, load_mode, reps, weight_g) VALUES ('set', 'se', 0, 'normal', 'external', 5, 100000)",
    );
    await db.run("DELETE FROM sessions WHERE id = 's1'");
    expect(await db.get('SELECT COUNT(*) AS n FROM session_sets')).toEqual({ n: 0 });
  });

  test('user_profile holds at most one row', async () => {
    const db = await createTestDb();
    const insert = (id: number) =>
      db.run(
        "INSERT INTO user_profile (id, weight_unit, distance_unit, week_starts_on, created_at, updated_at) VALUES (?, 'kg', 'km', 1, 1, 1)",
        [id],
      );
    await insert(1);
    await expect(insert(2)).rejects.toThrow(/CHECK/);
  });
});
