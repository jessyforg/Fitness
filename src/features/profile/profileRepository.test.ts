import { createTestDb } from '@/db/testing/createTestDb';

import { getPreferences, setPreferences } from './preferencesRepository';
import { getProfile, ProfileError, updateProfile } from './profileRepository';

test('a fresh profile is empty, not invented', async () => {
  const db = await createTestDb();
  expect(await getProfile(db)).toEqual({
    displayName: null,
    fitnessLevel: null,
    heightMm: null,
    preferredCategories: [],
    objectives: [],
    equipment: [],
  });
});

test('fields and lists save, and units are kept', async () => {
  const db = await createTestDb();
  await setPreferences(db, { weightUnit: 'lb', weekStartsOn: 0 }, 1);
  await updateProfile(
    db,
    {
      displayName: '  Sam  ',
      fitnessLevel: 'beginner',
      heightMm: 1780,
      objectives: ['endurance', 'endurance', 'mobility'],
      equipment: ['dumbbell'],
    },
    2,
  );
  await updateProfile(db, { objectives: ['general_health'] }, 3);
  expect(await getProfile(db)).toMatchObject({
    displayName: 'Sam',
    fitnessLevel: 'beginner',
    heightMm: 1780,
    objectives: ['general_health'],
    equipment: ['dumbbell'],
  });
  expect(await getPreferences(db)).toEqual({
    weightUnit: 'lb',
    distanceUnit: 'km',
    weekStartsOn: 0,
  });
  await updateProfile(db, { displayName: '', heightMm: null }, 4);
  expect(await getProfile(db)).toMatchObject({ displayName: null, heightMm: null });
});

test('an implausible height is refused', async () => {
  const db = await createTestDb();
  await expect(updateProfile(db, { heightMm: 178 }, 1)).rejects.toThrow(ProfileError);
});
