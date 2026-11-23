import { subscribeChanges } from '@/db/changes';
import { createTestDb } from '@/db/testing/createTestDb';

import { getSettings, setSetting } from './settingsRepository';

test('a new install has the default settings', async () => {
  const db = await createTestDb();
  expect((await getSettings(db)).theme).toBe('system');
});

test('saves a setting, replaces it, and announces the change', async () => {
  const db = await createTestDb();
  const changes: string[][] = [];
  const stop = subscribeChanges((t) => changes.push(t));
  await setSetting(db, 'theme', 'light');
  await setSetting(db, 'theme', 'dark');
  stop();
  expect((await getSettings(db)).theme).toBe('dark');
  expect(await db.all('SELECT * FROM app_settings')).toHaveLength(1);
  expect(changes).toEqual([['app_settings'], ['app_settings']]);
});
