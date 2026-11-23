import type { Migration } from '../driver';

/**
 * Supersets: a workout exercise or routine item can be joined to the one after it. A run of
 * joined exercises is done back to back, with rest only after the last (src/domain/supersets.ts).
 */
export const supersets: Migration = {
  version: 10,
  name: 'supersets',
  up: async (db) => {
    await db.exec(`
      ALTER TABLE session_exercises ADD COLUMN superset_next INTEGER NOT NULL DEFAULT 0
        CHECK (superset_next IN (0, 1));
      ALTER TABLE routine_items ADD COLUMN superset_next INTEGER NOT NULL DEFAULT 0
        CHECK (superset_next IN (0, 1));
    `);
  },
};
