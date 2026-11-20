import { subscribeChanges } from '@/db/changes';
import { createTestDb } from '@/db/testing/createTestDb';

import { getPreferences, setPreferences } from './preferencesRepository';

test('defaults to kilograms and kilometres', async () => {
  const db = await createTestDb();
  expect(await getPreferences(db)).toEqual({
    weightUnit: 'kg',
    distanceUnit: 'km',
    weekStartsOn: 1,
  });
});

test('saves one unit without changing the other, and announces it', async () => {
  const db = await createTestDb();
  const changes: string[][] = [];
  const stop = subscribeChanges((t) => changes.push(t));
  await setPreferences(db, { weightUnit: 'lb' }, 10);
  await setPreferences(db, { distanceUnit: 'mi' }, 20);
  stop();
  expect(await getPreferences(db)).toEqual({
    weightUnit: 'lb',
    distanceUnit: 'mi',
    weekStartsOn: 1,
  });
  expect(changes).toEqual([['user_profile'], ['user_profile']]);
  expect(await db.get('SELECT COUNT(*) AS n FROM user_profile')).toEqual({ n: 1 });
});
