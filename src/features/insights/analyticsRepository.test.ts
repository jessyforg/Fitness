import { createTestDb } from '@/db/testing/createTestDb';
import { completionRate } from '@/domain/analytics';
import { scheduleRoutine, startScheduled } from '@/features/plans/scheduleRepository';
import {
  addSessionExercise,
  addSet,
  getSessionDetail,
  setCompleted,
  updateCardio,
  updateSet,
} from '@/features/sessions/sessionDetailRepository';
import {
  deleteSessionFromHistory,
  finishSession,
  startSession,
} from '@/features/sessions/sessionRepository';

import {
  cardioActivities,
  cardioSeries,
  heaviestLiftSince,
  loggedExercises,
  scheduledSince,
  sessionFacts,
  setsPerMuscle,
  strengthSeries,
  topExercises,
  volumeBetween,
} from './analyticsRepository';

const BENCH = 'builtin:exercise:barbell-bench-press';
type Db = Awaited<ReturnType<typeof createTestDb>>;
const at = (date: string) => Date.parse(`${date}T08:00:00Z`);

async function bench(db: Db, date: string, sets: [number, number, ('normal' | 'warmup')?][]) {
  const s = await startSession(db, {
    activityTypeId: 'builtin:activity:weight-training',
    now: at(date),
    offsetMinutes: 0,
  });
  const exId = await addSessionExercise(db, s.id, BENCH);
  for (let i = 1; i < sets.length; i++) await addSet(db, exId);
  const rows = (await getSessionDetail(db, s.id))!.exercises[0]!.sets;
  for (const [i, [kg, reps, kind]] of sets.entries()) {
    await updateSet(db, rows[i]!.id, { weightG: kg * 1000, reps, setKind: kind ?? 'normal' });
    await setCompleted(db, rows[i]!.id, at(date) + 60_000);
  }
  await finishSession(db, s.id, at(date) + 1_800_000);
  return s.id;
}

async function run(db: Db, date: string, distanceM: number | null) {
  const s = await startSession(db, {
    activityTypeId: 'builtin:activity:running',
    now: at(date),
    offsetMinutes: 0,
  });
  if (distanceM !== null) await updateCardio(db, s.id, { distanceM });
  await finishSession(db, s.id, at(date) + 1_500_000);
  return s.id;
}

test('session facts: finished sessions only, with category and distance', async () => {
  const db = await createTestDb();
  await bench(db, '2026-11-02', [[60, 5]]);
  const runId = await run(db, '2026-11-03', 5000);
  await startSession(db, { activityTypeId: 'builtin:activity:yoga', now: at('2026-11-04') });
  expect(await sessionFacts(db)).toEqual([
    expect.objectContaining({ localDate: '2026-11-02', durationS: 1800, distanceM: null }),
    expect.objectContaining({
      localDate: '2026-11-03',
      durationS: 1500,
      distanceM: 5000,
      categoryName: 'Running and walking',
    }),
  ]);
  expect(await sessionFacts(db, '2026-11-03')).toHaveLength(1);
  await deleteSessionFromHistory(db, runId, at('2026-11-05'));
  expect(await sessionFacts(db)).toHaveLength(1);
});

test('strength series: heaviest counted set and best estimate per session', async () => {
  const db = await createTestDb();
  await bench(db, '2026-11-02', [
    [100, 3, 'warmup'],
    [60, 10],
    [70, 3],
  ]);
  await bench(db, '2026-11-05', [[75, 12]]); // > 10 reps: no estimate
  expect(await strengthSeries(db, BENCH)).toEqual([
    expect.objectContaining({ localDate: '2026-11-02', heaviestG: 70_000, estimatedMaxG: 80_000 }),
    expect.objectContaining({ localDate: '2026-11-05', heaviestG: 75_000, estimatedMaxG: null }),
  ]);
  expect(await heaviestLiftSince(db, BENCH, '2026-11-03')).toBe(75_000);
  expect(await heaviestLiftSince(db, BENCH, '2026-11-06')).toBeNull();
  expect(await loggedExercises(db)).toEqual([{ id: BENCH, name: 'Barbell bench press' }]);
});

test('cardio series keeps sessions without a distance as missing, not zero', async () => {
  const db = await createTestDb();
  await run(db, '2026-11-01', 5000);
  await run(db, '2026-11-02', null);
  const series = await cardioSeries(db, 'builtin:activity:running');
  expect(series.map((p) => p.distanceM)).toEqual([5000, null]);
  expect(await cardioActivities(db)).toEqual([{ id: 'builtin:activity:running', name: 'Running' }]);
});

test('scheduled activities feed the completion rate', async () => {
  const db = await createTestDb();
  const done = await scheduleRoutine(db, 'builtin:routine:mobility-flow', '2026-11-01');
  await scheduleRoutine(db, 'builtin:routine:mobility-flow', '2026-11-02');
  const session = await startScheduled(db, done, at('2026-11-01'));
  await finishSession(db, session.id, at('2026-11-01') + 60_000);
  const rows = await scheduledSince(db, '2026-10-01');
  expect(completionRate(rows, '2026-11-10')).toEqual({ completed: 1, total: 2, rate: 0.5 });
});

describe('setsPerMuscle', () => {
  test('counts completed working sets by primary muscle, within the dates', async () => {
    const db = await createTestDb();
    await bench(db, '2026-11-16', [
      [40, 8, 'warmup'],
      [60, 8],
      [60, 8],
    ]);
    await bench(db, '2026-11-18', [[62.5, 6]]);
    await bench(db, '2026-11-25', [[65, 5]]); // after the range
    // An unfinished set in a finished session does not count.
    const s = await startSession(db, {
      activityTypeId: 'builtin:activity:weight-training',
      now: at('2026-11-17'),
      offsetMinutes: 0,
    });
    await addSessionExercise(db, s.id, 'builtin:exercise:barbell-back-squat');
    await finishSession(db, s.id, at('2026-11-17') + 600_000);

    expect(await setsPerMuscle(db, '2026-11-16', '2026-11-23')).toEqual([
      { muscle: 'chest', sets: 3 },
    ]);
  });

  test('an in-progress session does not count', async () => {
    const db = await createTestDb();
    const s = await startSession(db, {
      activityTypeId: 'builtin:activity:weight-training',
      now: at('2026-11-16'),
      offsetMinutes: 0,
    });
    const exId = await addSessionExercise(db, s.id, BENCH);
    const [set] = (await getSessionDetail(db, s.id))!.exercises[0]!.sets;
    await setCompleted(db, set!.id, at('2026-11-16'));
    expect(exId).toBeTruthy();
    expect(await setsPerMuscle(db, '2026-11-16', '2026-11-23')).toEqual([]);
  });
});

describe('month totals', () => {
  test('volume counts completed working sets with ordinary load, within the dates', async () => {
    const db = await createTestDb();
    await bench(db, '2026-11-02', [
      [40, 10, 'warmup'],
      [60, 8],
      [60, 8],
    ]);
    await bench(db, '2026-12-01', [[100, 1]]);
    expect(await volumeBetween(db, '2026-11-01', '2026-12-01')).toBe(2 * 60_000 * 8);
    expect(await volumeBetween(db, '2026-10-01', '2026-11-01')).toBe(0);
  });

  test('top exercises by completed working sets', async () => {
    const db = await createTestDb();
    await bench(db, '2026-11-02', [
      [60, 8],
      [60, 8],
    ]);
    expect(await topExercises(db, '2026-11-01', '2026-12-01', 5)).toEqual([
      { exerciseId: BENCH, name: 'Barbell bench press', sets: 2 },
    ]);
  });
});
