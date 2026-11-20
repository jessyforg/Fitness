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
  strengthSeries,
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
