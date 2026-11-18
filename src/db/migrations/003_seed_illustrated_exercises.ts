import type { Migration } from '../driver';
import { SEED_EXERCISES_V3, SEED_MEDIA_V3 } from '../seed/workoutGuide';

// Fixed so seed rows are identical on every install: 2026-11-18T00:00:00Z.
const SEEDED_AT = Date.UTC(2026, 10, 18);

/**
 * Adds the illustrated exercises and attaches drawings to built-in exercises from migration 002.
 * INSERT OR IGNORE and the is_builtin guard keep it idempotent and away from user data.
 */
export const seedIllustratedExercises: Migration = {
  version: 3,
  name: 'seed illustrated exercises',
  up: async (db) => {
    for (const e of SEED_EXERCISES_V3) {
      await db.run(
        `INSERT OR IGNORE INTO exercises
           (id, category_id, name, description, instructions, equipment, measure, media_uri, is_builtin, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
        [
          e.id,
          e.categoryId,
          e.name,
          e.description,
          e.instructions.join('\n'),
          e.equipment,
          e.measure,
          e.mediaSlug ? `workout-guide:${e.mediaSlug}` : null,
          SEEDED_AT,
          SEEDED_AT,
        ],
      );
      const muscles = [
        ...e.primaryMuscles.map((m) => [m, 'primary'] as const),
        ...e.secondaryMuscles.map((m) => [m, 'secondary'] as const),
      ];
      for (const [muscle, role] of muscles) {
        await db.run(
          'INSERT OR IGNORE INTO exercise_muscles (exercise_id, muscle, role) VALUES (?, ?, ?)',
          [e.id, muscle, role],
        );
      }
    }
    for (const [id, slug] of Object.entries(SEED_MEDIA_V3)) {
      await db.run(
        'UPDATE exercises SET media_uri = ? WHERE id = ? AND is_builtin = 1 AND media_uri IS NULL',
        [`workout-guide:${slug}`, id],
      );
    }
  },
};
