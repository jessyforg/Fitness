import path from 'node:path';

import { renderRouter, screen } from 'expo-router/testing-library';

import { createTestDb } from '@/db/testing/createTestDb';
import type { NodeDb } from '@/db/testing/nodeDriver';
import { createGoal } from '@/features/goals/goalRepository';
import {
  addSessionExercise,
  getSessionDetail,
  setCompleted,
  updateSessionFields,
  updateSet,
} from '@/features/sessions/sessionDetailRepository';
import { finishSession, startSession } from '@/features/sessions/sessionRepository';
import { toLocalDate } from '@/domain/dates';

const APP_DIR = path.resolve(__dirname, '../../../app');

type TestGlobal = { __fittrackTestDb?: NodeDb };
const testGlobal = globalThis as TestGlobal;
afterEach(() => {
  delete testGlobal.__fittrackTestDb;
});

test('a new install shows the welcome state and no numbers', async () => {
  testGlobal.__fittrackTestDb = await createTestDb();
  await renderRouter(APP_DIR, { initialUrl: '/' });
  expect(await screen.findByText('Welcome to FitTrack')).toBeOnTheScreen();
  expect(screen.queryByText('Sessions this week')).not.toBeOnTheScreen();
});

test('with history: this week, goal progress, recent activity and new records', async () => {
  const db = await createTestDb();
  testGlobal.__fittrackTestDb = db;
  const now = Date.now();
  const s = await startSession(db, {
    activityTypeId: 'builtin:activity:weight-training',
    now: now - 1000,
  });
  await addSessionExercise(db, s.id, 'builtin:exercise:barbell-bench-press');
  const [set] = (await getSessionDetail(db, s.id))!.exercises[0]!.sets;
  await updateSet(db, set!.id, { weightG: 60_000, reps: 5 });
  await setCompleted(db, set!.id, now - 500);
  await updateSessionFields(db, s.id, { durationOverrideS: 2700 });
  await finishSession(db, s.id, now);
  await createGoal(
    db,
    { kind: 'weekly_sessions', targetValue: 3, startDate: toLocalDate(now) },
    now,
  );

  await renderRouter(APP_DIR, { initialUrl: '/' });
  expect(await screen.findByText('Sessions this week')).toBeOnTheScreen();
  expect(screen.getByText('45:00')).toBeOnTheScreen();
  expect(screen.getByText('1 day')).toBeOnTheScreen();
  expect(await screen.findByText('3 sessions a week')).toBeOnTheScreen();
  expect(screen.getByText('1 session this week')).toBeOnTheScreen();
  expect(await screen.findByText('Recent activity')).toBeOnTheScreen();
  expect(screen.getByText('Weight training')).toBeOnTheScreen();
  expect(await screen.findByText('Barbell bench press · Heaviest weight')).toBeOnTheScreen();
  expect(screen.queryByText('Welcome to FitTrack')).not.toBeOnTheScreen();
});
