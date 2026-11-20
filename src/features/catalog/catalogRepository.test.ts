import { subscribeChanges } from '@/db/changes';
import { createTestDb } from '@/db/testing/createTestDb';
import type { ExerciseInput } from '@/domain/exerciseInput';

import {
  archiveExercise,
  createCustomActivityType,
  createCustomExercise,
  getExercise,
  listActivityTypes,
  listCategories,
  searchExercises,
} from './catalogRepository';

const STRENGTH = 'builtin:category:strength';
const NOW = Date.UTC(2026, 10, 17, 9, 0);

const input: ExerciseInput = {
  name: 'Zercher squat',
  categoryId: STRENGTH,
  equipment: 'barbell',
  measure: 'reps_weight',
  primaryMuscles: ['shoulders'],
  secondaryMuscles: ['triceps', 'core'],
  description: 'Angled press.',
};

describe('categories and activity types', () => {
  test('lists categories in order', async () => {
    const db = await createTestDb();
    const categories = await listCategories(db);
    expect(categories.map((c) => c.key)).toEqual([
      'strength',
      'bodyweight',
      'running_walking',
      'cycling_cardio',
      'hiit',
      'mobility',
      'sports_other',
    ]);
    expect(categories[0]).toEqual({
      id: STRENGTH,
      key: 'strength',
      name: 'Strength training',
      trackingMode: 'strength',
    });
  });

  test('lists activity types, optionally by category, without archived ones', async () => {
    const db = await createTestDb();
    const running = await listActivityTypes(db, 'builtin:category:running-walking');
    expect(running.map((t) => t.name)).toEqual(['Running', 'Treadmill run', 'Walking']);
    expect(running[0]).toMatchObject({ supportsDistance: true, isBuiltin: true });
    await db.run("UPDATE activity_types SET archived_at = 1 WHERE name = 'Walking'");
    expect((await listActivityTypes(db)).some((t) => t.name === 'Walking')).toBe(false);
  });

  test('creates a custom activity type', async () => {
    const db = await createTestDb();
    const result = await createCustomActivityType(db, {
      categoryId: 'builtin:category:sports-other',
      name: ' Padel ',
      supportsDistance: false,
    });
    if (!result.ok) throw new Error('expected success');
    const types = await listActivityTypes(db, 'builtin:category:sports-other');
    expect(types.find((t) => t.id === result.id)).toMatchObject({
      name: 'Padel',
      isBuiltin: false,
    });
  });

  test.each([
    ['  ', { name: 'Enter a name' }],
    [' running ', { name: 'An activity with this name already exists' }],
  ])('rejects the custom activity name %p', async (name, errors) => {
    const db = await createTestDb();
    const result = await createCustomActivityType(db, {
      categoryId: 'builtin:category:sports-other',
      name,
      supportsDistance: false,
    });
    expect(result).toEqual({ ok: false, errors });
  });

  test('rejects an unknown category for a custom activity', async () => {
    const db = await createTestDb();
    expect(
      await createCustomActivityType(db, {
        categoryId: 'nope',
        name: 'Padel',
        supportsDistance: false,
      }),
    ).toEqual({ ok: false, errors: { categoryId: 'Choose a category' } });
  });
});

describe('searchExercises', () => {
  test('matches part of the name, ignoring case, sorted by name', async () => {
    const db = await createTestDb();
    const results = await searchExercises(db, { query: 'BENCH' });
    const names = results.map((r) => r.name);
    expect(names).toEqual(expect.arrayContaining(['Barbell bench press', 'Dumbbell bench press']));
    for (const name of names) expect(name.toLowerCase()).toContain('bench');
    expect(names).toEqual(
      [...names].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' })),
    );
    expect(results.find((r) => r.name === 'Barbell bench press')).toEqual({
      id: 'builtin:exercise:barbell-bench-press',
      name: 'Barbell bench press',
      categoryId: STRENGTH,
      equipment: 'barbell',
      primaryMuscles: ['chest'],
      isBuiltin: true,
      mediaUri: 'workout-guide:bench-press',
    });
  });

  test.each(['%', '_', '100%', 'a_b'])('treats %p literally', async (query) => {
    const db = await createTestDb();
    expect(await searchExercises(db, { query })).toEqual([]);
  });

  test('every word must match, in any order', async () => {
    const db = await createTestDb();
    const names = (await searchExercises(db, { query: '  bench   barbell ' })).map((r) => r.name);
    expect(names).toContain('Barbell bench press');
    for (const name of names) {
      expect(name.toLowerCase()).toContain('bench');
      expect(name.toLowerCase()).toContain('barbell');
    }
    expect(await searchExercises(db, { query: 'bench zzz' })).toEqual([]);
  });

  test('an apostrophe matches only names containing one', async () => {
    const db = await createTestDb();
    const names = (await searchExercises(db, { query: "'" })).map((r) => r.name);
    expect(names.length).toBeGreaterThan(0);
    for (const name of names) expect(name).toContain("'");
  });

  test('combines muscle, equipment and category filters', async () => {
    const db = await createTestDb();
    const results = await searchExercises(db, {
      muscle: 'chest',
      equipment: 'dumbbell',
      categoryId: STRENGTH,
    });
    expect(results.map((r) => r.name)).toContain('Dumbbell bench press');
    for (const r of results) {
      expect(r).toMatchObject({ equipment: 'dumbbell', categoryId: STRENGTH });
      expect(r.primaryMuscles).toContain('chest');
    }
  });

  test('a muscle filter matches primary muscles only', async () => {
    const db = await createTestDb();
    const names = (await searchExercises(db, { muscle: 'triceps' })).map((r) => r.name);
    expect(names).toContain('Triceps pushdown');
    expect(names).not.toContain('Barbell bench press');
  });

  test('excludes archived exercises', async () => {
    const db = await createTestDb();
    await db.run("UPDATE exercises SET archived_at = 1 WHERE name = 'Plank'");
    const names = (await searchExercises(db, { query: 'plank' })).map((r) => r.name);
    expect(names).not.toContain('Plank');
    expect(names).toContain('Side plank');
  });

  test('returns everything with no filters', async () => {
    const db = await createTestDb();
    const all = await searchExercises(db, {});
    const count = await db.get<{ n: number }>('SELECT COUNT(*) AS n FROM exercises');
    expect(all).toHaveLength(count!.n);
  });
});

describe('getExercise', () => {
  test('returns full detail with instructions as steps', async () => {
    const db = await createTestDb();
    const bench = await getExercise(db, 'builtin:exercise:barbell-bench-press');
    expect(bench).toMatchObject({
      name: 'Barbell bench press',
      measure: 'reps_weight',
      primaryMuscles: ['chest'],
      secondaryMuscles: ['shoulders', 'triceps'],
    });
    expect(bench?.instructions).toHaveLength(4);
    expect(bench?.instructions[0]).toMatch(/^Lie on the bench/);
  });

  test('returns null for an unknown id', async () => {
    const db = await createTestDb();
    expect(await getExercise(db, 'nope')).toBeNull();
  });
});

describe('createCustomExercise', () => {
  test('saves the exercise and its muscles, and announces the change', async () => {
    const db = await createTestDb();
    const changes: string[][] = [];
    const unsubscribe = subscribeChanges((tables) => changes.push(tables));
    const result = await createCustomExercise(db, input, NOW);
    unsubscribe();

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(await getExercise(db, result.id)).toMatchObject({
      name: 'Zercher squat',
      isBuiltin: false,
      description: 'Angled press.',
      instructions: [],
      primaryMuscles: ['shoulders'],
      secondaryMuscles: ['core', 'triceps'],
    });
    expect(changes).toEqual([['exercises']]);
  });

  test('rejects a name already used, ignoring case and spaces', async () => {
    const db = await createTestDb();
    const result = await createCustomExercise(db, { ...input, name: ' barbell BENCH press ' }, NOW);
    expect(result).toEqual({
      ok: false,
      errors: { name: 'An exercise with this name already exists' },
    });
  });

  test('allows reusing the name of an archived exercise', async () => {
    const db = await createTestDb();
    const first = await createCustomExercise(db, input, NOW);
    if (!first.ok) throw new Error('setup failed');
    await archiveExercise(db, first.id, NOW);
    expect((await createCustomExercise(db, input, NOW)).ok).toBe(true);
  });

  test('returns validation errors without writing', async () => {
    const db = await createTestDb();
    const result = await createCustomExercise(db, { ...input, name: '', primaryMuscles: [] }, NOW);
    expect(result.ok).toBe(false);
    expect(await db.get('SELECT COUNT(*) AS n FROM exercises WHERE is_builtin = 0')).toEqual({
      n: 0,
    });
  });

  test('only accepts categories that use exercises', async () => {
    const db = await createTestDb();
    const result = await createCustomExercise(
      db,
      { ...input, categoryId: 'builtin:category:running-walking' },
      NOW,
    );
    expect(result).toEqual({ ok: false, errors: { categoryId: 'Choose a category' } });
  });
});

describe('archiveExercise', () => {
  test('hides a custom exercise from search but keeps the row', async () => {
    const db = await createTestDb();
    const created = await createCustomExercise(db, input, NOW);
    if (!created.ok) throw new Error('setup failed');
    await archiveExercise(db, created.id, NOW);
    expect(await searchExercises(db, { query: 'zercher' })).toEqual([]);
    expect(await getExercise(db, created.id)).not.toBeNull();
  });

  test('refuses to archive a built-in exercise', async () => {
    const db = await createTestDb();
    await expect(archiveExercise(db, 'builtin:exercise:barbell-bench-press', NOW)).rejects.toThrow(
      /built-in/i,
    );
  });
});

describe('duplicate names (review fixes)', () => {
  test('a name differing only by inner spaces is a duplicate', async () => {
    const db = await createTestDb();
    const result = await createCustomExercise(
      db,
      { ...input, name: 'Barbell   bench  press' },
      NOW,
    );
    expect(result).toEqual({
      ok: false,
      errors: { name: 'An exercise with this name already exists' },
    });
  });

  test('a name differing only by accented-letter case is a duplicate', async () => {
    const db = await createTestDb();
    expect((await createCustomExercise(db, { ...input, name: 'Élévation latérale' }, NOW)).ok).toBe(
      true,
    );
    const again = await createCustomExercise(db, { ...input, name: 'élévation LATÉRALE' }, NOW);
    expect(again.ok).toBe(false);
  });

  test('two simultaneous saves of the same name create one exercise', async () => {
    const db = await createTestDb();
    const results = await Promise.all([
      createCustomExercise(db, input, NOW),
      createCustomExercise(db, input, NOW),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(await searchExercises(db, { query: 'zercher' })).toHaveLength(1);
  });

  test('a name with % or _ is found by searching for it literally', async () => {
    const db = await createTestDb();
    await createCustomExercise(db, { ...input, name: '50% squat_hold' }, NOW);
    expect((await searchExercises(db, { query: '50%' })).map((e) => e.name)).toEqual([
      '50% squat_hold',
    ]);
    expect((await searchExercises(db, { query: 't_h' })).map((e) => e.name)).toEqual([
      '50% squat_hold',
    ]);
  });
});
