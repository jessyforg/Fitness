// Each screen test that opens a deep route directly (/routine/edit, /session/[id]) is in its own
// file: in one file, a second such test inherited navigation state and lost typed text.
import path from 'node:path';

import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { createTestDb } from '@/db/testing/createTestDb';
import type { NodeDb } from '@/db/testing/nodeDriver';
import { getSessionDetail } from '@/features/sessions/sessionDetailRepository';
import { getActiveSession } from '@/features/sessions/sessionRepository';

import {
  addExercisesToRoutine,
  createRoutine,
  getRoutine,
  updateRoutineItem,
} from './routineRepository';
import { startFromRoutine } from './scheduleRepository';

const APP_DIR = path.resolve(__dirname, '../../../app');
const BENCH = 'builtin:exercise:barbell-bench-press';
const PLANK = 'builtin:exercise:plank';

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
  test('set in kg, stored in grams; only lifting exercises ask for it', async () => {
    const { db, id } = await routineWith([BENCH, PLANK]);
    await renderRouter(APP_DIR, { initialUrl: `/routine/edit?id=${id}` });
    const weight = await screen.findByLabelText('Barbell bench press weight in kg');
    await fireEvent(weight, 'focus');
    await fireEvent.changeText(weight, '62,5');
    await fireEvent(weight, 'blur');
    await waitFor(async () =>
      expect((await getRoutine(db, id))!.items[0]!.targetWeightG).toBe(62_500),
    );
    expect(screen.queryByLabelText(/^Plank weight/)).not.toBeOnTheScreen();
  });

  test('starting the routine fills every set with that weight', async () => {
    const { db, id } = await routineWith([BENCH]);
    const [item] = (await getRoutine(db, id))!.items;
    await updateRoutineItem(db, item!.id, { targetWeightG: 60_000 });
    await startFromRoutine(db, id, { now: Date.now() });
    const session = await getActiveSession(db);
    const sets = (await getSessionDetail(db, session!.id))!.exercises[0]!.sets;
    expect(sets).toHaveLength(3);
    expect(sets.every((s) => s.weightG === 60_000)).toBe(true);
  });
});
