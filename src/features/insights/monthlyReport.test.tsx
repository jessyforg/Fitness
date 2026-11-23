import path from 'node:path';

import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { createTestDb } from '@/db/testing/createTestDb';
import type { NodeDb } from '@/db/testing/nodeDriver';
import {
  addSessionExercise,
  addSet,
  getSessionDetail,
  setCompleted,
  updateSet,
} from '@/features/sessions/sessionDetailRepository';
import { finishSession, startSession } from '@/features/sessions/sessionRepository';

const APP_DIR = path.resolve(__dirname, '../../../app');
const WEIGHTS = 'builtin:activity:weight-training';
const BENCH = 'builtin:exercise:barbell-bench-press';
const at = (date: string) => Date.parse(`${date}T08:00:00Z`);

type TestGlobal = { __fittrackTestDb?: NodeDb };
const testGlobal = globalThis as TestGlobal;
afterEach(() => {
  delete testGlobal.__fittrackTestDb;
});

async function bench(db: NodeDb, date: string, kg: number[], reps = 5) {
  const s = await startSession(db, { activityTypeId: WEIGHTS, now: at(date), offsetMinutes: 0 });
  const ex = await addSessionExercise(db, s.id, BENCH);
  for (let i = 1; i < kg.length; i++) await addSet(db, ex);
  const sets = (await getSessionDetail(db, s.id))!.exercises[0]!.sets;
  for (const [i, w] of kg.entries()) {
    await updateSet(db, sets[i]!.id, { weightG: w * 1000, reps });
    await setCompleted(db, sets[i]!.id, at(date) + 60_000);
  }
  await finishSession(db, s.id, at(date) + 3_600_000);
}

test('a month in review: totals with the change from last month, records, muscles', async () => {
  const db = await createTestDb();
  testGlobal.__fittrackTestDb = db;
  await bench(db, '2026-10-05', [50]);
  await bench(db, '2026-11-03', [60, 60]);
  await bench(db, '2026-11-10', [70]);
  await renderRouter(APP_DIR, { initialUrl: '/report/2026-11' });

  expect(await screen.findByText('November 2026')).toBeOnTheScreen();
  expect(screen.getByLabelText('Sessions: 2')).toBeOnTheScreen();
  expect(screen.getByText('+1 vs October')).toBeOnTheScreen();
  // 60×5×2 + 70×5 = 950 kg this month; 250 kg in October.
  expect(screen.getByLabelText('Lifted: 950 kg')).toBeOnTheScreen();
  expect(screen.getByText('+700 kg vs October')).toBeOnTheScreen();
  expect(screen.getByText(/^Records \(\d+\)$/)).toBeOnTheScreen();
  expect(screen.getAllByText('Barbell bench press · Heaviest weight').length).toBeGreaterThan(0);
  expect(screen.getByText('Barbell bench press')).toBeOnTheScreen();
  expect(screen.getByLabelText('Chest: 3 sets')).toBeOnTheScreen();
  expect(screen.getByTestId('muscle-map')).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('button', { name: 'Previous month, October 2026' }));
  expect(await screen.findByText('October 2026')).toBeOnTheScreen();
  expect(await screen.findByLabelText('Sessions: 1')).toBeOnTheScreen();
});

test('a month with nothing in it says so', async () => {
  testGlobal.__fittrackTestDb = await createTestDb();
  await renderRouter(APP_DIR, { initialUrl: '/report/2026-02' });
  expect(await screen.findByText('No finished sessions this month.')).toBeOnTheScreen();
});

test('Insights links to this month, and shows sets per muscle group', async () => {
  const db = await createTestDb();
  testGlobal.__fittrackTestDb = db;
  await bench(db, new Date().toISOString().slice(0, 10), [60, 60]);
  await renderRouter(APP_DIR, { initialUrl: '/insights' });
  expect(await screen.findByText('Sets per muscle group')).toBeOnTheScreen();
  expect(await screen.findByLabelText('Chest: 2 sets')).toBeOnTheScreen();
  expect(screen.getByLabelText('Muscle map. Worked: Chest.')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: /^Monthly report/ }));
  expect(await screen.findByLabelText('Sessions: 1')).toBeOnTheScreen();
});
