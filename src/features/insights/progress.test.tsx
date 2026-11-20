import path from 'node:path';

import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { createTestDb } from '@/db/testing/createTestDb';
import type { NodeDb } from '@/db/testing/nodeDriver';
import { addMeasurement } from '@/features/body/bodyRepository';
import { setPreferences } from '@/features/profile/preferencesRepository';
import {
  addSessionExercise,
  getSessionDetail,
  setCompleted,
  updateCardio,
  updateSessionFields,
  updateSet,
} from '@/features/sessions/sessionDetailRepository';
import { finishSession, startSession } from '@/features/sessions/sessionRepository';

const APP_DIR = path.resolve(__dirname, '../../../app');
const DAY = 86_400_000;

type TestGlobal = { __fittrackTestDb?: NodeDb };
const testGlobal = globalThis as TestGlobal;
afterEach(() => {
  delete testGlobal.__fittrackTestDb;
});

async function setup() {
  const db = await createTestDb();
  testGlobal.__fittrackTestDb = db;
  return db;
}

/** A finished session started just now (so it is in this week), lasting `minutes`. */
async function session(db: NodeDb, activityTypeId: string, minutes: number) {
  const now = Date.now();
  const s = await startSession(db, { activityTypeId, now: now - 1000 });
  await updateSessionFields(db, s.id, { durationOverrideS: minutes * 60 });
  return s;
}

describe('Insights progress', () => {
  test('this week counts real sessions and active time; a new install has none', async () => {
    const db = await setup();
    const run = await session(db, 'builtin:activity:running', 30);
    await updateCardio(db, run.id, { distanceM: 5000 });
    await finishSession(db, run.id, Date.now());
    const yoga = await session(db, 'builtin:activity:yoga', 20);
    await finishSession(db, yoga.id, Date.now());

    await renderRouter(APP_DIR, { initialUrl: '/insights' });
    expect(await screen.findByText('Sessions')).toBeOnTheScreen();
    expect(screen.getByText('50:00')).toBeOnTheScreen(); // active time
    expect(screen.getByText('5 km')).toBeOnTheScreen();
    expect(screen.getByLabelText('Running and walking: 1 session')).toBeOnTheScreen();
    expect(screen.getByText('Current day streak')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Show values: Sessions per week' }));
    expect(screen.getAllByText('2 sessions').length).toBeGreaterThan(0);
  });

  test('strength shows the heaviest set per session, in the chosen unit', async () => {
    const db = await setup();
    await setPreferences(db, { weightUnit: 'lb' }, 1);
    for (const [daysAgo, kg] of [
      [3, 60],
      [1, 65],
    ] as const) {
      const start = Date.now() - daysAgo * DAY;
      const s = await startSession(db, {
        activityTypeId: 'builtin:activity:weight-training',
        now: start,
      });
      await addSessionExercise(db, s.id, 'builtin:exercise:barbell-bench-press');
      const [set] = (await getSessionDetail(db, s.id))!.exercises[0]!.sets;
      await updateSet(db, set!.id, { weightG: kg * 1000, reps: 5 });
      await setCompleted(db, set!.id, start + 1000);
      await finishSession(db, s.id, start + 60_000);
    }
    await renderRouter(APP_DIR, { initialUrl: '/insights' });
    expect(await screen.findByText('Barbell bench press: heaviest set')).toBeOnTheScreen();
    expect(screen.getByText(/^Latest: 143.3 lb/)).toBeOnTheScreen();
  });

  test('body weight appears once logged', async () => {
    const db = await setup();
    const s = await session(db, 'builtin:activity:yoga', 10);
    await finishSession(db, s.id, Date.now());
    await addMeasurement(db, { metric: 'weight', value: 80_000, localDate: '2026-11-01' }, 1);
    await renderRouter(APP_DIR, { initialUrl: '/insights' });
    expect(await screen.findByText('Body weight')).toBeOnTheScreen();
    expect(screen.getByText(/^Latest: 80 kg/)).toBeOnTheScreen();
  });
});
