import type { Migration } from '../driver';

const METRICS: [key: string, name: string, unit: string | null][] = [
  ['laps', 'Laps', null],
  ['goals', 'Goals', null],
  ['points', 'Points', null],
  ['sets_won', 'Sets won', null],
  ['games_won', 'Games won', null],
  ['elevation_gain', 'Elevation gain', 'm'],
  ['rounds', 'Rounds', null],
];

/**
 * Interval timer state (so a paused or skipped timer is correct after a restart; see
 * src/domain/intervals.ts) and built-in metrics for sports and other activities.
 */
export const intervalsAndMetrics: Migration = {
  version: 5,
  name: 'interval timer and sports metrics',
  up: async (db) => {
    await db.exec(`
      ALTER TABLE interval_details ADD COLUMN timer_started_at INTEGER;
      ALTER TABLE interval_details ADD COLUMN paused_at INTEGER;
      ALTER TABLE interval_details ADD COLUMN paused_ms INTEGER NOT NULL DEFAULT 0 CHECK (paused_ms >= 0);
      ALTER TABLE interval_details ADD COLUMN skipped_ms INTEGER NOT NULL DEFAULT 0 CHECK (skipped_ms >= 0);
    `);
    for (const [key, name, unit] of METRICS) {
      await db.run(
        `INSERT OR IGNORE INTO metric_definitions (id, key, name, unit, value_kind, is_builtin)
         VALUES (?, ?, ?, ?, 'integer', 1)`,
        [`builtin:metric:${key.replace(/_/g, '-')}`, key, name, unit],
      );
    }
  },
};
