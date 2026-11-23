// Screen tests that open /session/[id] directly; kept in their own file (see routineWeights).
import path from 'node:path';

import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { createTestDb } from '@/db/testing/createTestDb';
import type { NodeDb } from '@/db/testing/nodeDriver';
import { getSettings } from '@/features/profile/settingsRepository';

import { addSessionExercise, getSessionDetail, updateSet } from './sessionDetailRepository';
import { startSession } from './sessionRepository';

const APP_DIR = path.resolve(__dirname, '../../../app');
const WEIGHTS = 'builtin:activity:weight-training';
const SQUAT = 'builtin:exercise:barbell-back-squat';
const CURL = 'builtin:exercise:dumbbell-biceps-curl';

type TestGlobal = { __fittrackTestDb?: NodeDb };
const testGlobal = globalThis as TestGlobal;
afterEach(() => {
  delete testGlobal.__fittrackTestDb;
});

async function sessionWith(exerciseId: string, weightG: number) {
  const db = await createTestDb();
  testGlobal.__fittrackTestDb = db;
  const session = await startSession(db, { activityTypeId: WEIGHTS, now: Date.now() });
  await addSessionExercise(db, session.id, exerciseId);
  const [set] = (await getSessionDetail(db, session.id))!.exercises[0]!.sets;
  await updateSet(db, set!.id, { weightG, reps: 5 });
  return { db, session };
}

test('barbell: plates for each side, then warm-ups added before the working set', async () => {
  const { db, session } = await sessionWith(SQUAT, 100_000);
  await renderRouter(APP_DIR, { initialUrl: `/session/${session.id}` });
  await fireEvent.press(
    await screen.findByRole('button', { name: 'Plates and warm-up for Barbell back squat' }),
  );

  expect(await screen.findByText('Each side: 25 + 15 kg')).toBeOnTheScreen();
  expect(screen.getByText('40% · 40 kg × 8')).toBeOnTheScreen();
  expect(screen.getByText('80% · 80 kg × 3')).toBeOnTheScreen();

  // Without the 15 kg plates, 100 kg is 25 + 10 + 5 a side.
  await fireEvent.press(screen.getByRole('button', { name: 'Plate 15 kg' }));
  expect(await screen.findByText('Each side: 25 + 10 + 5 kg')).toBeOnTheScreen();
  await waitFor(async () => expect((await getSettings(db)).platesKg.plates).not.toContain(1500));

  await fireEvent.press(screen.getByRole('button', { name: 'Add 3 warm-up sets' }));
  await waitFor(async () => {
    const sets = (await getSessionDetail(db, session.id))!.exercises[0]!.sets;
    expect(sets.map((s) => [s.setKind, s.weightG])).toEqual([
      ['warmup', 40_000],
      ['warmup', 60_000],
      ['warmup', 80_000],
      ['normal', 100_000],
    ]);
  });
  // The working set keeps number 1; the warm-ups are named on their own.
  expect(await screen.findByLabelText('Barbell back squat warm-up set 1 reps')).toHaveDisplayValue(
    '8',
  );
  expect(screen.getByLabelText('Barbell back squat set 1 reps')).toHaveDisplayValue('5');
});

test('a weight the plates cannot make says how far off it is', async () => {
  const { session } = await sessionWith(SQUAT, 61_000);
  await renderRouter(APP_DIR, { initialUrl: `/session/${session.id}` });
  await fireEvent.press(
    await screen.findByRole('button', { name: 'Plates and warm-up for Barbell back squat' }),
  );
  expect(await screen.findByText('Each side: 20 kg')).toBeOnTheScreen();
  expect(screen.getByText("Your plates can't make 61 kg; this is 1 kg lighter.")).toBeOnTheScreen();
});

test('dumbbells get warm-ups but no plate diagram', async () => {
  const { session } = await sessionWith(CURL, 20_000);
  await renderRouter(APP_DIR, { initialUrl: `/session/${session.id}` });
  await fireEvent.press(await screen.findByRole('button', { name: /^Plates and warm-up for/ }));
  expect(await screen.findByText('Warm-up sets')).toBeOnTheScreen();
  expect(screen.queryByText(/^Each side/)).not.toBeOnTheScreen();
  expect(screen.getByText('40% · 8 kg × 8')).toBeOnTheScreen();
});
