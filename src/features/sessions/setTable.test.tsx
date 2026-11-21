// Screen tests that open /session/[id] directly; kept in their own file (see routineWeights).
import path from 'node:path';

import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Vibration } from 'react-native';

import { createTestDb } from '@/db/testing/createTestDb';
import type { NodeDb } from '@/db/testing/nodeDriver';

import {
  addSessionExercise,
  getSessionDetail,
  setCompleted,
  updateSet,
} from './sessionDetailRepository';
import { finishSession, startSession } from './sessionRepository';

const APP_DIR = path.resolve(__dirname, '../../../app');
const WEIGHTS = 'builtin:activity:weight-training';
const BENCH = 'builtin:exercise:barbell-bench-press';

type TestGlobal = { __fittrackTestDb?: NodeDb };
const testGlobal = globalThis as TestGlobal;
afterEach(() => {
  delete testGlobal.__fittrackTestDb;
  jest.restoreAllMocks();
});

test('set table: last time copies into the set; ticking buzzes once; warm-ups show W', async () => {
  const db = await createTestDb();
  testGlobal.__fittrackTestDb = db;
  const first = await startSession(db, { activityTypeId: WEIGHTS, now: Date.now() - 86_400_000 });
  await addSessionExercise(db, first.id, BENCH);
  const [old] = (await getSessionDetail(db, first.id))!.exercises[0]!.sets;
  await updateSet(db, old!.id, { weightG: 60_000, reps: 8 });
  await setCompleted(db, old!.id, Date.now() - 86_000_000);
  await finishSession(db, first.id, Date.now() - 85_000_000);

  const session = await startSession(db, { activityTypeId: WEIGHTS, now: Date.now() });
  await addSessionExercise(db, session.id, BENCH);
  const vibrate = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => {});
  await renderRouter(APP_DIR, { initialUrl: `/session/${session.id}` });

  await fireEvent.press(
    await screen.findByRole('button', {
      name: 'Use last time for Barbell bench press set 1: 60 kg × 8',
    }),
  );
  expect(await screen.findByLabelText('Barbell bench press set 1 weight in kg')).toHaveDisplayValue(
    '60',
  );
  const [set] = (await getSessionDetail(db, session.id))!.exercises[0]!.sets;
  expect(set).toMatchObject({ weightG: 60_000, reps: 8 });

  await fireEvent.press(screen.getByRole('checkbox', { name: 'Barbell bench press set 1 done' }));
  await waitFor(() => expect(vibrate).toHaveBeenCalledTimes(1));
  await fireEvent.press(screen.getByRole('checkbox', { name: 'Barbell bench press set 1 done' }));
  expect(vibrate).toHaveBeenCalledTimes(1); // unticking does not buzz

  await act(() => updateSet(db, set!.id, { setKind: 'warmup' }));
  expect(await screen.findByText('W')).toBeOnTheScreen();
});
