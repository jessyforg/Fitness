import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { createTestDb } from '@/db/testing/createTestDb';
import { intervalClock } from '@/domain/intervals';

import {
  configureIntervals,
  listMetricDefinitions,
  pauseIntervalTimer,
  resumeIntervalTimer,
  setSessionMetric,
  skipIntervalPhase,
  startIntervalTimer,
  setRoundExercise,
} from './intervalRepository';
import { addSessionExercise, getSessionDetail } from './sessionDetailRepository';
import { finishSession, startSession } from './sessionRepository';

const HIIT = 'builtin:activity:hiit';
const T0 = Date.UTC(2026, 10, 18, 8, 0);
const s = (seconds: number) => T0 + seconds * 1000;

async function hiit(path?: string) {
  const db = await createTestDb(path);
  const session = await startSession(db, { activityTypeId: HIIT, now: T0 });
  await configureIntervals(db, session.id, { rounds: 3, workS: 40, restS: 20 });
  return { db, session };
}

const clockAt = async (db: Awaited<ReturnType<typeof createTestDb>>, id: string, now: number) => {
  const i = (await getSessionDetail(db, id))!.intervals!;
  return intervalClock(i, i.timer, now);
};

describe('interval timer', () => {
  test('configuring stores rounds, work and rest; the timer has not started', async () => {
    const { db, session } = await hiit();
    expect((await getSessionDetail(db, session.id))?.intervals).toEqual({
      rounds: 3,
      workS: 40,
      restS: 20,
      roundsCompleted: 0,
      timer: { startedAt: null, pausedAt: null, pausedMs: 0, skippedMs: 0 },
    });
  });

  test('runs, pauses, resumes and skips from stored timestamps', async () => {
    const { db, session } = await hiit();
    await startIntervalTimer(db, session.id, s(0));
    expect(await clockAt(db, session.id, s(10))).toMatchObject({ phase: 'work', remainingS: 30 });
    await pauseIntervalTimer(db, session.id, s(10));
    expect(await clockAt(db, session.id, s(500))).toMatchObject({ remainingS: 30, paused: true });
    await resumeIntervalTimer(db, session.id, s(500));
    expect(await clockAt(db, session.id, s(505))).toMatchObject({ remainingS: 25, paused: false });
    await skipIntervalPhase(db, session.id, s(505));
    expect(await clockAt(db, session.id, s(505))).toMatchObject({ phase: 'rest', remainingS: 20 });
  });

  test('a pause survives closing and reopening the database', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'fittrack-'));
    try {
      const file = path.join(dir, 'db.sqlite');
      const { db, session } = await hiit(file);
      await startIntervalTimer(db, session.id, s(0));
      await pauseIntervalTimer(db, session.id, s(70)); // round 2, 30 s of work left
      db.close();
      const reopened = await createTestDb(file);
      expect(await clockAt(reopened, session.id, s(9999))).toMatchObject({
        phase: 'work',
        round: 2,
        remainingS: 30,
        paused: true,
      });
      reopened.close();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test('settings cannot change once the timer has started', async () => {
    const { db, session } = await hiit();
    await startIntervalTimer(db, session.id, s(0));
    await expect(
      configureIntervals(db, session.id, { rounds: 5, workS: 30, restS: 10 }),
    ).rejects.toThrow(/started/);
  });

  test.each([
    { rounds: 0, workS: 40, restS: 20 },
    { rounds: 3, workS: 2, restS: 20 },
    { rounds: 3, workS: 40, restS: -1 },
  ])('rejects invalid settings %p', async (config) => {
    const db = await createTestDb();
    const session = await startSession(db, { activityTypeId: HIIT, now: T0 });
    await expect(configureIntervals(db, session.id, config)).rejects.toThrow();
  });

  test('finishing early records the rounds actually completed', async () => {
    const { db, session } = await hiit();
    await startIntervalTimer(db, session.id, s(0));
    await finishSession(db, session.id, s(100)); // round 2 rest ended at 120: 2 rounds of work done
    expect((await getSessionDetail(db, session.id))?.intervals?.roundsCompleted).toBe(2);
  });

  test('ticking an exercise in a round records a completed set for that round', async () => {
    const { db, session } = await hiit();
    const ex = await addSessionExercise(db, session.id, 'builtin:exercise:burpee');
    await setRoundExercise(db, ex, 2, true, s(70));
    let sets = (await getSessionDetail(db, session.id))!.exercises[0]!.sets;
    expect(sets.filter((x) => x.roundNo === 2)).toEqual([
      expect.objectContaining({ roundNo: 2, completedAt: s(70) }),
    ]);
    await setRoundExercise(db, ex, 2, false, s(75));
    sets = (await getSessionDetail(db, session.id))!.exercises[0]!.sets;
    expect(sets.filter((x) => x.roundNo === 2)).toEqual([]);
  });
});

describe('session metrics', () => {
  test('built-in metrics can be set, including 0, and cleared', async () => {
    const db = await createTestDb();
    const session = await startSession(db, {
      activityTypeId: 'builtin:activity:football',
      now: T0,
    });
    const goals = (await listMetricDefinitions(db)).find((m) => m.key === 'goals')!;
    await setSessionMetric(db, session.id, goals.id, 2);
    await setSessionMetric(db, session.id, goals.id, 0);
    expect((await getSessionDetail(db, session.id))?.metrics).toEqual([
      { metricId: goals.id, key: 'goals', name: 'Goals', unit: null, value: 0 },
    ]);
    await setSessionMetric(db, session.id, goals.id, null);
    expect((await getSessionDetail(db, session.id))?.metrics).toEqual([]);
  });

  test('negative or non-finite values are rejected', async () => {
    const db = await createTestDb();
    const session = await startSession(db, {
      activityTypeId: 'builtin:activity:football',
      now: T0,
    });
    const laps = (await listMetricDefinitions(db)).find((m) => m.key === 'laps')!;
    await expect(setSessionMetric(db, session.id, laps.id, -1)).rejects.toThrow();
    await expect(setSessionMetric(db, session.id, laps.id, Number.NaN)).rejects.toThrow();
  });
});
