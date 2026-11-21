// Each screen test that opens a deep route directly (/routine/edit, /session/[id]) is in its own
// file: in one file, a second such test inherited navigation state and lost typed text.
import path from 'node:path';

import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { createTestDb } from '@/db/testing/createTestDb';
import type { NodeDb } from '@/db/testing/nodeDriver';
import { setPreferences } from '@/features/profile/preferencesRepository';

import { addExercisesToRoutine, createRoutine, getRoutine } from './routineRepository';

const APP_DIR = path.resolve(__dirname, '../../../app');
const BENCH = 'builtin:exercise:barbell-bench-press';

type TestGlobal = { __fittrackTestDb?: NodeDb };
const testGlobal = globalThis as TestGlobal;
afterEach(() => {
  delete testGlobal.__fittrackTestDb;
});

async function routineWith(exerciseIds: string[]) {
  const db = await createTestDb();
  testGlobal.__fittrackTestDb = db;
  const result = await createRoutine(
    db,
    { name: 'Push', activityTypeId: 'builtin:activity:weight-training' },
    1,
  );
  if (!result.ok) throw new Error('routine');
  await addExercisesToRoutine(db, result.id, exerciseIds);
  return { db, id: result.id };
}

describe('weight per exercise in a routine', () => {
  test('in pounds when chosen', async () => {
    const { db, id } = await routineWith([BENCH]);
    await setPreferences(db, { weightUnit: 'lb' }, 1);
    await renderRouter(APP_DIR, { initialUrl: `/routine/edit?id=${id}` });
    const weight = await screen.findByLabelText('Barbell bench press weight in lb');
    await fireEvent(weight, 'focus');
    await fireEvent.changeText(weight, '135');
    await fireEvent(weight, 'blur');
    await waitFor(async () =>
      expect((await getRoutine(db, id))!.items[0]!.targetWeightG).toBe(61_235),
    );
  });
});
