import { EQUIPMENT, EXERCISE_MEASURES, MUSCLES, TRACKING_MODES } from '@/domain/catalog';

import { seedCatalogue } from '../migrations/002_seed_catalogue';
import { createTestDb } from '../testing/createTestDb';
import { SEED_ACTIVITY_TYPES, SEED_CATEGORIES, SEED_EXERCISES } from './catalog';

const unique = (values: string[]) => new Set(values).size === values.length;

describe('seed catalogue data', () => {
  test('has the seven activity categories with valid tracking modes', () => {
    expect(SEED_CATEGORIES.map((c) => c.key)).toEqual([
      'strength',
      'bodyweight',
      'running_walking',
      'cycling_cardio',
      'hiit',
      'mobility',
      'sports_other',
    ]);
    for (const c of SEED_CATEGORIES) expect(TRACKING_MODES).toContain(c.trackingMode);
  });

  test('ids are unique and use the built-in prefix', () => {
    const ids = [...SEED_CATEGORIES, ...SEED_ACTIVITY_TYPES, ...SEED_EXERCISES].map((r) => r.id);
    expect(unique(ids)).toBe(true);
    for (const id of ids) expect(id).toMatch(/^builtin:(category|activity|exercise):[a-z0-9-]+$/);
  });

  test('names are unique within each kind', () => {
    expect(unique(SEED_ACTIVITY_TYPES.map((t) => t.name.toLowerCase()))).toBe(true);
    expect(unique(SEED_EXERCISES.map((e) => e.name.toLowerCase()))).toBe(true);
  });

  test('every activity type belongs to a seeded category', () => {
    const categoryIds = SEED_CATEGORIES.map((c) => c.id);
    for (const t of SEED_ACTIVITY_TYPES) expect(categoryIds).toContain(t.categoryId);
    for (const c of SEED_CATEGORIES) {
      expect(SEED_ACTIVITY_TYPES.some((t) => t.categoryId === c.id)).toBe(true);
    }
  });

  test.each(SEED_EXERCISES.map((e) => [e.name, e] as const))(
    '%s is complete and valid',
    (_n, e) => {
      expect(SEED_CATEGORIES.map((c) => c.id)).toContain(e.categoryId);
      expect(EQUIPMENT).toContain(e.equipment);
      expect(EXERCISE_MEASURES).toContain(e.measure);
      expect(e.primaryMuscles.length).toBeGreaterThan(0);
      for (const m of [...e.primaryMuscles, ...e.secondaryMuscles]) expect(MUSCLES).toContain(m);
      expect(e.primaryMuscles.filter((m) => e.secondaryMuscles.includes(m))).toEqual([]);
      expect(e.description.length).toBeGreaterThan(10);
      expect(e.instructions.length).toBeGreaterThanOrEqual(2);
    },
  );

  test('covers strength, bodyweight, HIIT and mobility exercises', () => {
    for (const key of ['strength', 'bodyweight', 'hiit', 'mobility']) {
      const id = SEED_CATEGORIES.find((c) => c.key === key)?.id;
      expect(SEED_EXERCISES.filter((e) => e.categoryId === id).length).toBeGreaterThanOrEqual(5);
    }
  });
});

describe('seed migration', () => {
  const count = async (db: Awaited<ReturnType<typeof createTestDb>>, table: string) =>
    (await db.get<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`))?.n;

  test('inserts every seed row', async () => {
    const db = await createTestDb();
    expect(await count(db, 'activity_categories')).toBe(SEED_CATEGORIES.length);
    expect(await count(db, 'activity_types')).toBe(SEED_ACTIVITY_TYPES.length);
    // Later migrations add more exercises, so count only this migration's rows.
    const ids = SEED_EXERCISES.map((e) => e.id);
    const inSeed = `IN (${ids.map(() => '?').join(', ')})`;
    expect(await db.get(`SELECT COUNT(*) AS n FROM exercises WHERE id ${inSeed}`, ids)).toEqual({
      n: SEED_EXERCISES.length,
    });
    const muscleRows = SEED_EXERCISES.reduce(
      (n, e) => n + e.primaryMuscles.length + e.secondaryMuscles.length,
      0,
    );
    expect(
      await db.get(`SELECT COUNT(*) AS n FROM exercise_muscles WHERE exercise_id ${inSeed}`, ids),
    ).toEqual({ n: muscleRows });
  });

  test('marks seeded rows as built-in and stores instructions as lines', async () => {
    const db = await createTestDb();
    const bench = SEED_EXERCISES[0]!;
    const row = await db.get<{ is_builtin: number; instructions: string }>(
      'SELECT is_builtin, instructions FROM exercises WHERE id = ?',
      [bench.id],
    );
    expect(row).toEqual({ is_builtin: 1, instructions: bench.instructions.join('\n') });
  });

  test('re-running the seed changes nothing', async () => {
    const db = await createTestDb();
    await db.run('UPDATE exercises SET archived_at = 5 WHERE id = ?', [SEED_EXERCISES[0]!.id]);
    const before = await count(db, 'exercises');
    await db.transaction((tx) => seedCatalogue.up(tx));
    expect(await count(db, 'exercises')).toBe(before);
    expect(
      await db.get('SELECT archived_at FROM exercises WHERE id = ?', [SEED_EXERCISES[0]!.id]),
    ).toEqual({ archived_at: 5 });
  });
});
