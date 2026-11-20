import path from 'node:path';

import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { createTestDb } from '@/db/testing/createTestDb';
import type { NodeDb } from '@/db/testing/nodeDriver';

import { getPreferences } from './preferencesRepository';
import { getProfile } from './profileRepository';

const APP_DIR = path.resolve(__dirname, '../../../app');

type TestGlobal = { __fittrackTestDb?: NodeDb };
const testGlobal = globalThis as TestGlobal;
afterEach(() => {
  delete testGlobal.__fittrackTestDb;
});

test('profile fields save as you go; height follows the distance unit', async () => {
  const db = await createTestDb();
  testGlobal.__fittrackTestDb = db;
  await renderRouter(APP_DIR, { initialUrl: '/profile' });

  const name = await screen.findByLabelText('Name');
  await fireEvent.changeText(name, 'Sam');
  await fireEvent(name, 'blur');
  await fireEvent.press(screen.getByRole('button', { name: 'Intermediate' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Improve endurance' }));
  const height = screen.getByLabelText('Height in cm');
  await fireEvent.changeText(height, '178');
  await fireEvent(height, 'blur');

  await waitFor(async () =>
    expect(await getProfile(db)).toMatchObject({
      displayName: 'Sam',
      fitnessLevel: 'intermediate',
      heightMm: 1780,
      objectives: ['endurance'],
    }),
  );

  await fireEvent.press(screen.getByRole('button', { name: 'Distance unit: mi' }));
  expect(await screen.findByLabelText('Height in in')).toHaveDisplayValue('70.1');
});

test('week start is a setting', async () => {
  const db = await createTestDb();
  testGlobal.__fittrackTestDb = db;
  await renderRouter(APP_DIR, { initialUrl: '/profile' });
  await fireEvent.press(await screen.findByRole('button', { name: 'Week starts on Sunday' }));
  await waitFor(async () => expect((await getPreferences(db)).weekStartsOn).toBe(0));
});

test('a name typed and left without leaving the field is still saved', async () => {
  const db = await createTestDb();
  testGlobal.__fittrackTestDb = db;
  await renderRouter(APP_DIR, { initialUrl: '/profile' });
  await fireEvent.changeText(await screen.findByLabelText('Name'), 'Alex');
  // No blur: the user switches straight to another tab, then the save delay passes.
  await act(() => router.navigate('/'));
  await waitFor(async () => expect((await getProfile(db)).displayName).toBe('Alex'));
});
