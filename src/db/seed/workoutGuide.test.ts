import { EQUIPMENT, EXERCISE_MEASURES, MUSCLES } from '@/domain/catalog';
import { EXERCISE_MEDIA } from '@/features/catalog/exerciseMedia.generated';

import { migrate } from '../migrate';
import { migrations } from '../migrations';
import { seedIllustratedExercises } from '../migrations/003_seed_illustrated_exercises';
import { createTestDb } from '../testing/createTestDb';
import { openNodeDb } from '../testing/nodeDriver';
import { SEED_CATEGORIES, SEED_EXERCISES } from './catalog';
import { SEED_EXERCISES_V3, SEED_MEDIA_V3 } from './workoutGuide';

const ALL = [...SEED_EXERCISES, ...SEED_EXERCISES_V3];
const EXERCISE_CATEGORIES = ['strength', 'bodyweight', 'hiit', 'mobility'].map(
  (key) => SEED_CATEGORIES.find((c) => c.key === key)!.id,
);

describe('illustrated exercise seed data', () => {
  test('adds 249 exercises', () => {
    expect(SEED_EXERCISES_V3).toHaveLength(249);
  });

  test('ids and names are unique across the whole catalogue', () => {
    const ids = ALL.map((e) => e.id);
    const names = ALL.map((e) => e.name.toLowerCase());
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(names).size).toBe(names.length);
  });

  test.each(SEED_EXERCISES_V3.map((e) => [e.name, e] as const))('%s is valid', (_n, e) => {
    expect(e.id).toMatch(/^builtin:exercise:[a-z0-9-]+$/);
    expect(EXERCISE_CATEGORIES).toContain(e.categoryId);
    expect(EQUIPMENT).toContain(e.equipment);
    expect(EXERCISE_MEASURES).toContain(e.measure);
    expect(e.primaryMuscles.length).toBeGreaterThan(0);
    for (const m of [...e.primaryMuscles, ...e.secondaryMuscles]) expect(MUSCLES).toContain(m);
    expect(e.primaryMuscles.filter((m) => e.secondaryMuscles.includes(m))).toEqual([]);
    expect(e.description.length).toBeGreaterThan(10);
    expect(e.instructions.length).toBeGreaterThanOrEqual(2);
    expect(e.mediaSlug && EXERCISE_MEDIA[e.mediaSlug]).toBeTruthy();
  });

  test('drawings for existing exercises point at real exercises and real drawings', () => {
    expect(Object.keys(SEED_MEDIA_V3)).toHaveLength(40);
    for (const [id, slug] of Object.entries(SEED_MEDIA_V3)) {
      expect(SEED_EXERCISES.map((e) => e.id)).toContain(id);
      expect(EXERCISE_MEDIA[slug]).toBeTruthy();
    }
  });
});

describe('migration 003', () => {
  test('a fresh install has the full catalogue with drawings', async () => {
    const db = await createTestDb();
    expect(await db.get('SELECT COUNT(*) AS n FROM exercises')).toEqual({ n: 295 });
    expect(
      await db.get("SELECT COUNT(*) AS n FROM exercises WHERE media_uri LIKE 'workout-guide:%'"),
    ).toEqual({ n: 289 });
    expect(
      await db.get(
        "SELECT media_uri FROM exercises WHERE id = 'builtin:exercise:barbell-bench-press'",
      ),
    ).toEqual({ media_uri: 'workout-guide:bench-press' });
  });

  test('upgrading keeps custom exercises untouched, even one whose name is now built in', async () => {
    const db = openNodeDb();
    await migrate(db, migrations.slice(0, 2));
    await db.run(
      `INSERT INTO exercises (id, category_id, name, equipment, measure, is_builtin, created_at, updated_at)
       VALUES ('custom-1', 'builtin:category:strength', 'Hip thrust', 'barbell', 'reps_weight', 0, 5, 5)`,
    );
    await migrate(db, migrations);
    expect(
      await db.get(
        "SELECT name, is_builtin, media_uri, updated_at FROM exercises WHERE id = 'custom-1'",
      ),
    ).toEqual({ name: 'Hip thrust', is_builtin: 0, media_uri: null, updated_at: 5 });
    expect(await db.get('PRAGMA user_version')).toEqual({ user_version: migrations.length });
  });

  test('re-running it changes nothing', async () => {
    const db = await createTestDb();
    await db.run(
      "UPDATE exercises SET archived_at = 9 WHERE id = 'builtin:exercise:incline-bench-press'",
    );
    await db.transaction((tx) => seedIllustratedExercises.up(tx));
    expect(await db.get('SELECT COUNT(*) AS n FROM exercises')).toEqual({ n: 295 });
    expect(
      await db.get(
        "SELECT archived_at FROM exercises WHERE id = 'builtin:exercise:incline-bench-press'",
      ),
    ).toEqual({ archived_at: 9 });
  });
});
