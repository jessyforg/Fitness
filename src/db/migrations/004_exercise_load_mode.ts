import type { Migration } from '../driver';

const ASSISTED = ['assisted-pull-up', 'assisted-chin-up', 'assisted-dip'].map(
  (slug) => `'builtin:exercise:${slug}'`,
);

const CATEGORY_KEY = '(SELECT key FROM activity_categories c WHERE c.id = exercises.category_id)';

/**
 * Adds exercises.load_mode (see src/domain/loadMode.ts) and sets it for every existing
 * exercise, built-in and custom, with the same rule as defaultLoadMode().
 */
export const exerciseLoadMode: Migration = {
  version: 4,
  name: 'exercise load mode',
  up: async (db) => {
    await db.exec(`
      ALTER TABLE exercises ADD COLUMN load_mode TEXT NOT NULL DEFAULT 'external'
        CHECK (load_mode IN ('external', 'bodyweight', 'weighted', 'assisted'));

      UPDATE exercises SET load_mode = CASE
        WHEN ${CATEGORY_KEY} NOT IN ('bodyweight', 'hiit', 'mobility') THEN 'external'
        WHEN measure <> 'reps_weight' THEN 'bodyweight'
        WHEN ${CATEGORY_KEY} = 'bodyweight' THEN 'weighted'
        ELSE 'external'
      END;

      UPDATE exercises SET load_mode = 'assisted' WHERE id IN (${ASSISTED.join(', ')});
    `);
  },
};
