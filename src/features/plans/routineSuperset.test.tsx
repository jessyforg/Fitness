import path from 'node:path';

import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { createTestDb } from '@/db/testing/createTestDb';
import type { NodeDb } from '@/db/testing/nodeDriver';

import { addRoutineItem, createRoutine, getRoutine } from './routineRepository';

const APP_DIR = path.resolve(__dirname, '../../../app');
const WEIGHTS = 'builtin:activity:weight-training';

type TestGlobal = { __fittrackTestDb?: NodeDb };
const testGlobal = globalThis as TestGlobal;
afterEach(() => {
  delete testGlobal.__fittrackTestDb;
});

test('the routine editor joins an exercise to the next in a superset', async () => {
  const db = await createTestDb();
  testGlobal.__fittrackTestDb = db;
  const created = await createRoutine(db, { name: 'Upper', activityTypeId: WEIGHTS }, 1);
  if (!created.ok) throw new Error('setup');
  await addRoutineItem(db, created.id, { exerciseId: 'builtin:exercise:barbell-bench-press' });
  await addRoutineItem(db, created.id, { exerciseId: 'builtin:exercise:barbell-row' });
  await renderRouter(APP_DIR, { initialUrl: `/routine/edit?id=${created.id}` });

  await fireEvent.press(
    await screen.findByRole('button', { name: 'Superset Barbell bench press with Barbell row' }),
  );
  expect(await screen.findByText('Superset A')).toBeOnTheScreen();
  // The last exercise has nothing after it to join.
  expect(screen.queryByRole('button', { name: /^Superset Barbell row/ })).not.toBeOnTheScreen();
  await waitFor(() =>
    expect(
      screen.getByRole('button', { name: 'Unlink Barbell bench press from Barbell row' }),
    ).toBeOnTheScreen(),
  );
  expect((await getRoutine(db, created.id))!.items.map((i) => i.supersetNext)).toEqual([
    true,
    false,
  ]);
});
