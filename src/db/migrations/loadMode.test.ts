import { createCustomExercise } from '@/features/catalog/catalogRepository';

import { createTestDb } from '../testing/createTestDb';

const modeOf = async (db: Awaited<ReturnType<typeof createTestDb>>, slug: string) =>
  (
    await db.get<{ load_mode: string }>('SELECT load_mode FROM exercises WHERE id = ?', [
      `builtin:exercise:${slug}`,
    ])
  )?.load_mode;

describe('exercise load modes (migration 004)', () => {
  test.each([
    ['assisted-pull-up', 'assisted'],
    ['assisted-chin-up', 'assisted'],
    ['assisted-dip', 'assisted'],
    ['weighted-pull-up', 'weighted'],
    ['weighted-chin-up', 'weighted'],
    ['weighted-dip', 'weighted'],
    ['weighted-push-up', 'weighted'],
    ['push-up', 'bodyweight'],
    ['plank', 'bodyweight'],
    ['dead-hang', 'bodyweight'],
    ['barbell-bench-press', 'external'],
    ['goblet-squat', 'external'],
    ['burpee', 'bodyweight'],
    ['kettlebell-thruster', 'external'],
  ])('%s is %s', async (slug, mode) => {
    const db = await createTestDb();
    expect(await modeOf(db, slug)).toBe(mode);
  });

  test('rejects an unknown load mode', async () => {
    const db = await createTestDb();
    await expect(
      db.run("UPDATE exercises SET load_mode = 'magic' WHERE id = 'builtin:exercise:plank'"),
    ).rejects.toThrow(/CHECK/);
  });

  test.each([
    ['builtin:category:bodyweight', 'reps', 'bodyweight'],
    ['builtin:category:bodyweight', 'reps_weight', 'weighted'],
    ['builtin:category:hiit', 'reps', 'bodyweight'],
    ['builtin:category:strength', 'reps_weight', 'external'],
  ] as const)('a custom exercise in %s measured by %s is %s', async (categoryId, measure, mode) => {
    const db = await createTestDb();
    const result = await createCustomExercise(
      db,
      {
        name: 'Custom move',
        categoryId,
        equipment: 'none',
        measure,
        primaryMuscles: ['core'],
        secondaryMuscles: [],
      },
      1,
    );
    if (!result.ok) throw new Error('setup failed');
    expect(await db.get('SELECT load_mode FROM exercises WHERE id = ?', [result.id])).toEqual({
      load_mode: mode,
    });
  });
});
