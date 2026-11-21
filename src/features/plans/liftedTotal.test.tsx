// Each screen test that opens a deep route directly (/routine/edit, /session/[id]) is in its own
// file: in one file, a second such test inherited navigation state and lost typed text.
import path from 'node:path';

import { renderRouter, screen } from 'expo-router/testing-library';

import { createTestDb } from '@/db/testing/createTestDb';
import type { NodeDb } from '@/db/testing/nodeDriver';
import {
  getSessionDetail,
  setCompleted,
  updateSet,
} from '@/features/sessions/sessionDetailRepository';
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

describe('total lifted during a workout', () => {
  test('adds up done working sets as they are ticked, overall and per exercise', async () => {
    const { db, id } = await routineWith([BENCH]);
    const [item] = (await getRoutine(db, id))!.items;
    await updateRoutineItem(db, item!.id, { targetWeightG: 60_000 });
    await startFromRoutine(db, id, { now: Date.now() });
    const session = (await getActiveSession(db))!;
    const sets = (await getSessionDetail(db, session.id))!.exercises[0]!.sets;
    for (const s of sets) await updateSet(db, s.id, { reps: 10 });

    await renderRouter(APP_DIR, { initialUrl: `/session/${session.id}` });
    expect(await screen.findByLabelText('Total lifted 0 kg, 0 sets done')).toBeOnTheScreen();

    await setCompleted(db, sets[0]!.id, Date.now());
    await setCompleted(db, sets[1]!.id, Date.now());
    expect(await screen.findByLabelText('Total lifted 1200 kg, 2 sets done')).toBeOnTheScreen();
    expect(screen.getByText('Lifted 1200 kg')).toBeOnTheScreen();
  });
});
