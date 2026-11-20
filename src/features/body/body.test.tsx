import path from 'node:path';

import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { createTestDb } from '@/db/testing/createTestDb';
import type { NodeDb } from '@/db/testing/nodeDriver';
import { setPreferences } from '@/features/profile/preferencesRepository';

import { listMeasurements } from './bodyRepository';

const APP_DIR = path.resolve(__dirname, '../../../app');

type TestGlobal = { __fittrackTestDb?: NodeDb };
const testGlobal = globalThis as TestGlobal;
afterEach(() => {
  delete testGlobal.__fittrackTestDb;
});

test('log body weight in pounds; it is stored in grams and can be deleted', async () => {
  const db = await createTestDb();
  testGlobal.__fittrackTestDb = db;
  await setPreferences(db, { weightUnit: 'lb' }, 1);
  await renderRouter(APP_DIR, { initialUrl: '/body' });

  expect(await screen.findByText('No body weight logged yet.')).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByLabelText('Body weight in lb'), '176.4');
  await fireEvent.press(screen.getByRole('button', { name: 'Save measurement' }));
  expect(await screen.findByText('176.4 lb')).toBeOnTheScreen();
  expect((await listMeasurements(db, 'weight'))[0]!.value).toBe(80_014);

  await fireEvent.press(screen.getByRole('button', { name: /^Delete 176.4 lb on / }));
  await fireEvent.press(screen.getByRole('button', { name: 'Delete' }));
  expect(await screen.findByText('No body weight logged yet.')).toBeOnTheScreen();
});

test('a typo is refused with a reason; waist is entered in cm', async () => {
  const db = await createTestDb();
  testGlobal.__fittrackTestDb = db;
  await renderRouter(APP_DIR, { initialUrl: '/body' });
  await fireEvent.changeText(await screen.findByLabelText('Body weight in kg'), '8');
  await fireEvent.press(screen.getByRole('button', { name: 'Save measurement' }));
  expect(await screen.findByText('That body weight looks wrong')).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('button', { name: 'Waist' }));
  await fireEvent.changeText(screen.getByLabelText('Waist in cm'), '82.5');
  await fireEvent.press(screen.getByRole('button', { name: 'Save measurement' }));
  expect(await screen.findByText('82.5 cm')).toBeOnTheScreen();
  expect((await listMeasurements(db, 'waist'))[0]!.value).toBe(825);
});
