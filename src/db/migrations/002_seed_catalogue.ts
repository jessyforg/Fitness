import type { Migration } from '../driver';
import { SEED_ACTIVITY_TYPES, SEED_CATEGORIES, SEED_EXERCISES } from '../seed/catalog';

// Fixed so seed rows are identical on every install: 2026-01-01T00:00:00Z.
const SEEDED_AT = Date.UTC(2026, 0, 1);

/** Inserts the built-in catalogue. INSERT OR IGNORE keeps it idempotent and never touches user edits. */
export const seedCatalogue: Migration = {
  version: 2,
  name: 'seed built-in catalogue',
  up: async (db) => {
    for (const [index, c] of SEED_CATEGORIES.entries()) {
      await db.run(
        `INSERT OR IGNORE INTO activity_categories (id, key, name, sort_order, tracking_mode, is_builtin)
         VALUES (?, ?, ?, ?, ?, 1)`,
        [c.id, c.key, c.name, index, c.trackingMode],
      );
    }
    for (const t of SEED_ACTIVITY_TYPES) {
      await db.run(
        `INSERT OR IGNORE INTO activity_types (id, category_id, name, supports_distance, is_builtin)
         VALUES (?, ?, ?, ?, 1)`,
        [t.id, t.categoryId, t.name, t.supportsDistance ? 1 : 0],
      );
    }
    for (const e of SEED_EXERCISES) {
      await db.run(
        `INSERT OR IGNORE INTO exercises
           (id, category_id, name, description, instructions, equipment, measure, is_builtin, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
        [
          e.id,
          e.categoryId,
          e.name,
          e.description,
          e.instructions.join('\n'),
          e.equipment,
          e.measure,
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
  },
};
