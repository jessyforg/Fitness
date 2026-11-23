// Screen tests that open /session/[id] directly; kept in their own file (see routineWeights).
import path from 'node:path';

import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { createTestDb } from '@/db/testing/createTestDb';
import type { NodeDb } from '@/db/testing/nodeDriver';

import { addSessionExercise, getSessionDetail } from './sessionDetailRepository';
import { startSession } from './sessionRepository';

const APP_DIR = path.resolve(__dirname, '../../../app');
const WEIGHTS = 'builtin:activity:weight-training';
const BENCH = 'builtin:exercise:barbell-bench-press';
const ROW = 'builtin:exercise:barbell-row';

type TestGlobal = { __fittrackTestDb?: NodeDb };
const testGlobal = globalThis as TestGlobal;
afterEach(() => {
  delete testGlobal.__fittrackTestDb;
});

test('a superset: grouped, no rest between its exercises, rest after the last', async () => {
  const db = await createTestDb();
  testGlobal.__fittrackTestDb = db;
  const session = await startSession(db, { activityTypeId: WEIGHTS, now: Date.now() });
  await addSessionExercise(db, session.id, BENCH);
  await addSessionExercise(db, session.id, ROW);
  await renderRouter(APP_DIR, { initialUrl: `/session/${session.id}` });

  await fireEvent.press(
    await screen.findByRole('button', { name: 'Superset Barbell bench press with Barbell row' }),
  );
  // Checked through the screen only: polling the database mid-flow stalls the test renderer.
  expect(await screen.findByText('Superset A')).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('checkbox', { name: 'Barbell bench press set 1 done' }));
  await waitFor(async () =>
    expect(
      (await getSessionDetail(db, session.id))!.exercises[0]!.sets[0]!.completedAt,
    ).not.toBeNull(),
  );
  expect(screen.queryByTestId('rest-banner')).not.toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('checkbox', { name: 'Barbell row set 1 done' }));
  await waitFor(async () =>
    expect(
      (await getSessionDetail(db, session.id))!.exercises[1]!.sets[0]!.completedAt,
    ).not.toBeNull(),
  );
  expect(await screen.findByTestId('rest-banner')).toBeOnTheScreen();

  await fireEvent.press(
    await screen.findByRole('button', { name: 'Unlink Barbell bench press from Barbell row' }),
  );
  await waitFor(() => expect(screen.queryByText('Superset A')).not.toBeOnTheScreen());
  expect((await getSessionDetail(db, session.id))!.exercises[0]!.supersetNext).toBe(false);
});
