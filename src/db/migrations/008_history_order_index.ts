import type { Migration } from '../driver';

/**
 * History, exercise history and the dashboard list finished sessions newest first. With years
 * of sessions, sorting them all for every page was the slowest query in the app; this index
 * lets SQLite read them in order and stop at the page size.
 */
export const historyOrderIndex: Migration = {
  version: 8,
  name: 'history order index',
  up: async (db) => {
    await db.exec(
      'CREATE INDEX IF NOT EXISTS sessions_status_started ON sessions(status, started_at, id)',
    );
  },
};
