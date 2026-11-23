import type { Migration } from '../driver';

/**
 * Key/value app settings (theme, and later plate, warm-up and rest-alert settings). Values are
 * text parsed by `src/domain/settings.ts`, so new settings need no further migration.
 */
export const appSettings: Migration = {
  version: 9,
  name: 'app settings',
  up: async (db) => {
    await db.exec('CREATE TABLE app_settings (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL)');
  },
};
