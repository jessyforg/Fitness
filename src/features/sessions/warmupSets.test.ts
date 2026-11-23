import { createTestDb } from '@/db/testing/createTestDb';

import {
  addSessionExercise,
  addWarmupSets,
  getSessionDetail,
  setCompleted,
  updateSet,
} from './sessionDetailRepository';
import { startSession } from './sessionRepository';

const WEIGHTS = 'builtin:activity:weight-training';
const SQUAT = 'builtin:exercise:barbell-back-squat';
const T0 = Date.UTC(2026, 10, 23, 7, 0);

async function squatSession() {
  const db = await createTestDb();
  const session = await startSession(db, { activityTypeId: WEIGHTS, now: T0 });
  const exerciseId = await addSessionExercise(db, session.id, SQUAT);
  const detail = await getSessionDetail(db, session.id);
  const set = detail!.exercises[0]!.sets[0]!;
  await updateSet(db, set.id, { weightG: 100_000, reps: 5 });
  return { db, session, exerciseId };
}

test('warm-up sets go before the working sets, in order, as warm-ups', async () => {
  const { db, session, exerciseId } = await squatSession();
  await addWarmupSets(db, exerciseId, [
    { weightG: 40_000, reps: 8 },
    { weightG: 60_000, reps: 5 },
  ]);
  const sets = (await getSessionDetail(db, session.id))!.exercises[0]!.sets;
  expect(sets.map((s) => [s.setKind, s.weightG, s.reps])).toEqual([
    ['warmup', 40_000, 8],
    ['warmup', 60_000, 5],
    ['normal', 100_000, 5],
  ]);
  expect(sets.map((s) => s.position)).toEqual([0, 1, 2]);
  expect(sets.every((s) => s.completedAt === null)).toBe(true);
});

test('adding warm-ups again goes after the ones already there, before the working sets', async () => {
  const { db, session, exerciseId } = await squatSession();
  await addWarmupSets(db, exerciseId, [{ weightG: 40_000, reps: 8 }]);
  const first = (await getSessionDetail(db, session.id))!.exercises[0]!.sets[0]!;
  await setCompleted(db, first.id, T0 + 60_000);
  await addWarmupSets(db, exerciseId, [{ weightG: 60_000, reps: 5 }]);
  const sets = (await getSessionDetail(db, session.id))!.exercises[0]!.sets;
  expect(sets.map((s) => [s.setKind, s.weightG])).toEqual([
    ['warmup', 40_000],
    ['warmup', 60_000],
    ['normal', 100_000],
  ]);
});

test('nothing to add changes nothing', async () => {
  const { db, session, exerciseId } = await squatSession();
  await addWarmupSets(db, exerciseId, []);
  expect((await getSessionDetail(db, session.id))!.exercises[0]!.sets).toHaveLength(1);
});
