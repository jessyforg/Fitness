import path from 'node:path';

import { cleanup, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { AccessibilityInfo } from 'react-native';

import { createTestDb } from '@/db/testing/createTestDb';
import type { NodeDb } from '@/db/testing/nodeDriver';

import {
  configureIntervals,
  listMetricDefinitions,
  pauseIntervalTimer,
  setRoundExercise,
  setSessionMetric,
  skipIntervalPhase,
  startIntervalTimer,
} from './intervalRepository';
import {
  addSessionExercise,
  getSessionDetail,
  previousPerformance,
  setCompleted,
  updateSet,
} from './sessionDetailRepository';
import { finishSession, startSession } from './sessionRepository';

const APP_DIR = path.resolve(__dirname, '../../../app');

const mockUseKeepAwake = jest.fn();
jest.mock('expo-keep-awake', () => ({
  useKeepAwake: (...args: unknown[]) => mockUseKeepAwake(...args),
}));
type TestGlobal = { __fittrackTestDb?: NodeDb };
const testGlobal = globalThis as TestGlobal;
afterEach(() => {
  delete testGlobal.__fittrackTestDb;
});
const BURPEE = 'builtin:exercise:burpee';
const T0 = Date.UTC(2026, 10, 18, 9, 0);

async function shared() {
  const db = await createTestDb();
  testGlobal.__fittrackTestDb = db;
  return db;
}

describe('round ticks do not pollute strength history', () => {
  test('"Last time" ignores HIIT round ticks and finds the real previous sets', async () => {
    const db = await shared();
    const strength = await startSession(db, {
      activityTypeId: 'builtin:activity:calisthenics',
      now: T0,
    });
    await addSessionExercise(db, strength.id, BURPEE);
    const [set] = (await getSessionDetail(db, strength.id))!.exercises[0]!.sets;
    await updateSet(db, set!.id, { reps: 12 });
    await setCompleted(db, set!.id, T0 + 1000);
    await finishSession(db, strength.id, T0 + 2000);

    const hiit = await startSession(db, {
      activityTypeId: 'builtin:activity:hiit',
      now: T0 + 10_000,
    });
    const ex = await addSessionExercise(db, hiit.id, BURPEE);
    await setRoundExercise(db, ex, 1, true, T0 + 11_000);
    await finishSession(db, hiit.id, T0 + 12_000);

    const next = await startSession(db, {
      activityTypeId: 'builtin:activity:calisthenics',
      now: T0 + 20_000,
    });
    expect(await previousPerformance(db, BURPEE, next.id)).toEqual([
      { reps: 12, weightG: null, holdS: null, loadMode: 'bodyweight' },
    ]);
  });

  test('the HIIT summary lists the rounds each exercise was done in', async () => {
    const db = await shared();
    const hiit = await startSession(db, {
      activityTypeId: 'builtin:activity:hiit',
      now: Date.now(),
    });
    const ex = await addSessionExercise(db, hiit.id, BURPEE);
    await setRoundExercise(db, ex, 1, true, Date.now());
    await setRoundExercise(db, ex, 3, true, Date.now());
    await finishSession(db, hiit.id, Date.now());
    await renderRouter(APP_DIR, { initialUrl: `/session/${hiit.id}` });
    expect(await screen.findByText('Done in rounds 1, 3')).toBeOnTheScreen();
  });
});

describe('interval repository fixes', () => {
  test('setRoundExercise sets or clears, never toggles', async () => {
    const db = await createTestDb();
    const s = await startSession(db, { activityTypeId: 'builtin:activity:hiit', now: T0 });
    const ex = await addSessionExercise(db, s.id, BURPEE);
    await setRoundExercise(db, ex, 2, true, T0);
    await setRoundExercise(db, ex, 2, true, T0 + 1); // a repeated tap keeps it done
    let rounds = (await getSessionDetail(db, s.id))!.exercises[0]!.sets.filter(
      (x) => x.roundNo === 2,
    );
    expect(rounds).toHaveLength(1);
    await setRoundExercise(db, ex, 2, false, T0 + 2);
    rounds = (await getSessionDetail(db, s.id))!.exercises[0]!.sets.filter((x) => x.roundNo === 2);
    expect(rounds).toHaveLength(0);
  });

  test('a skip for a phase that already ended does nothing (double tap)', async () => {
    const db = await createTestDb();
    const s = await startSession(db, { activityTypeId: 'builtin:activity:hiit', now: T0 });
    await configureIntervals(db, s.id, { rounds: 3, workS: 40, restS: 20 });
    await startIntervalTimer(db, s.id, T0);
    await skipIntervalPhase(db, s.id, T0 + 5000, 'work-1');
    await skipIntervalPhase(db, s.id, T0 + 5000, 'work-1'); // second tap, phase is now rest-1
    const i = (await getSessionDetail(db, s.id))!.intervals!;
    expect(i.timer.skippedMs).toBe(35_000);
  });

  test('results must be whole numbers', async () => {
    const db = await createTestDb();
    const s = await startSession(db, { activityTypeId: 'builtin:activity:football', now: T0 });
    const goals = (await listMetricDefinitions(db)).find((m) => m.key === 'goals')!;
    await expect(setSessionMetric(db, s.id, goals.id, 2.5)).rejects.toThrow(/whole/);
  });
});

describe('interval tracker fixes', () => {
  test('setup values are saved as they are entered', async () => {
    const db = await shared();
    const s = await startSession(db, { activityTypeId: 'builtin:activity:hiit', now: Date.now() });
    await renderRouter(APP_DIR, { initialUrl: `/session/${s.id}` });
    await fireEvent.changeText(await screen.findByLabelText('Rounds'), '5');
    expect((await getSessionDetail(db, s.id))?.intervals?.rounds).toBe(5);
    await cleanup();
    await renderRouter(APP_DIR, { initialUrl: `/session/${s.id}` });
    expect(await screen.findByLabelText('Rounds')).toHaveDisplayValue('5');
  });

  test('reopening a running timer does not buzz or announce', async () => {
    const db = await shared();
    const s = await startSession(db, { activityTypeId: 'builtin:activity:hiit', now: Date.now() });
    await configureIntervals(db, s.id, { rounds: 3, workS: 40, restS: 20 });
    await startIntervalTimer(db, s.id, Date.now());
    const announce = jest.mocked(AccessibilityInfo.announceForAccessibility);
    announce.mockClear();
    await renderRouter(APP_DIR, { initialUrl: `/session/${s.id}` });
    expect(await screen.findByText('Work')).toBeOnTheScreen();
    expect(announce).not.toHaveBeenCalled();
  });

  test('a timer finished while paused says Done, not Paused', async () => {
    const db = await shared();
    const now = Date.now();
    const s = await startSession(db, { activityTypeId: 'builtin:activity:hiit', now });
    await configureIntervals(db, s.id, { rounds: 1, workS: 30, restS: 0 });
    await startIntervalTimer(db, s.id, now);
    await pauseIntervalTimer(db, s.id, now);
    await skipIntervalPhase(db, s.id, now);
    await renderRouter(APP_DIR, { initialUrl: `/session/${s.id}` });
    expect(await screen.findByText('Done')).toBeOnTheScreen();
    expect(screen.queryByText('Paused')).not.toBeOnTheScreen();
  });

  test('the screen stays awake while the timer runs, not while paused or done', async () => {
    const db = await shared();
    const s = await startSession(db, { activityTypeId: 'builtin:activity:hiit', now: Date.now() });
    await configureIntervals(db, s.id, { rounds: 3, workS: 40, restS: 20 });
    await startIntervalTimer(db, s.id, Date.now());
    mockUseKeepAwake.mockClear();
    await renderRouter(APP_DIR, { initialUrl: `/session/${s.id}` });
    expect(await screen.findByText('Work')).toBeOnTheScreen();
    expect(mockUseKeepAwake).toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('button', { name: 'Pause' }));
    expect(await screen.findByText('Paused')).toBeOnTheScreen();
    mockUseKeepAwake.mockClear();
    await fireEvent.changeText(screen.getByLabelText('Notes'), 'x'); // any re-render
    expect(mockUseKeepAwake).not.toHaveBeenCalled();
  });
});

describe('results card fix', () => {
  test('clearing a stored result keeps the field after a restart', async () => {
    const db = await shared();
    const s = await startSession(db, {
      activityTypeId: 'builtin:activity:football',
      now: Date.now(),
    });
    const goals = (await listMetricDefinitions(db)).find((m) => m.key === 'goals')!;
    await setSessionMetric(db, s.id, goals.id, 3);
    await renderRouter(APP_DIR, { initialUrl: `/session/${s.id}` });
    const field = await screen.findByLabelText('Goals');
    await fireEvent(field, 'focus');
    await fireEvent.changeText(field, '');
    await fireEvent.changeText(screen.getByLabelText('Goals'), '4');
    expect((await getSessionDetail(db, s.id))?.metrics[0]?.value).toBe(4);
  });
});
