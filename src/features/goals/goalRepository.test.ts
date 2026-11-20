import { createTestDb } from '@/db/testing/createTestDb';
import { addMeasurement } from '@/features/body/bodyRepository';
import {
  addSessionExercise,
  getSessionDetail,
  setCompleted,
  updateSet,
} from '@/features/sessions/sessionDetailRepository';
import {
  deleteSessionFromHistory,
  finishSession,
  startSession,
} from '@/features/sessions/sessionRepository';

import {
  activeGoalProgress,
  createGoal,
  getGoal,
  GoalError,
  listGoals,
  setGoalArchived,
  updateGoal,
} from './goalRepository';

const BENCH = 'builtin:exercise:barbell-bench-press';
const at = (date: string) => Date.parse(`${date}T08:00:00Z`);
type Db = Awaited<ReturnType<typeof createTestDb>>;

async function yoga(db: Db, date: string) {
  const s = await startSession(db, {
    activityTypeId: 'builtin:activity:yoga',
    now: at(date),
    offsetMinutes: 0,
  });
  await finishSession(db, s.id, at(date) + 1_200_000);
  return s.id;
}

test('create, edit, archive and restore a goal', async () => {
  const db = await createTestDb();
  const id = await createGoal(
    db,
    { kind: 'weekly_sessions', targetValue: 3, startDate: '2026-11-16' },
    1,
  );
  await updateGoal(db, id, { kind: 'weekly_sessions', targetValue: 4, startDate: '2026-11-16' }, 2);
  expect(await getGoal(db, id)).toMatchObject({ targetValue: 4, status: 'active' });
  await setGoalArchived(db, id, true, 3);
  expect(await listGoals(db)).toEqual([]);
  expect((await listGoals(db, true)).map((g) => g.id)).toEqual([id]);
  await setGoalArchived(db, id, false, 4);
  expect(await listGoals(db)).toHaveLength(1);
});

test('invalid goals are refused with a reason', async () => {
  const db = await createTestDb();
  const base = { kind: 'weekly_sessions' as const, startDate: '2026-11-16' };
  await expect(createGoal(db, { ...base, targetValue: 0 }, 1)).rejects.toThrow(GoalError);
  await expect(
    createGoal(db, { ...base, targetValue: 1, dueDate: '2026-11-01' }, 1),
  ).rejects.toThrow('before the start');
  await expect(
    createGoal(db, { kind: 'exercise_record', targetValue: 100_000, startDate: '2026-11-16' }, 1),
  ).rejects.toThrow('Choose an exercise');
});

test('progress follows history, including a deleted session', async () => {
  const db = await createTestDb();
  await createGoal(db, { kind: 'weekly_sessions', targetValue: 2, startDate: '2026-11-01' }, 1);
  await yoga(db, '2026-11-16');
  const second = await yoga(db, '2026-11-17');
  let [entry] = await activeGoalProgress(db, '2026-11-18');
  expect(entry!.progress).toMatchObject({ current: 2, achieved: true });
  await deleteSessionFromHistory(db, second, at('2026-11-18'));
  [entry] = await activeGoalProgress(db, '2026-11-18');
  expect(entry!.progress).toMatchObject({ current: 1, achieved: false });
});

test('lifting and body weight goals read their own data', async () => {
  const db = await createTestDb();
  await createGoal(
    db,
    { kind: 'exercise_record', targetValue: 80_000, exerciseId: BENCH, startDate: '2026-11-01' },
    1,
  );
  await createGoal(db, { kind: 'body_weight', targetValue: 75_000, startDate: '2026-11-01' }, 2);
  await addMeasurement(db, { metric: 'weight', value: 80_000, localDate: '2026-10-30' }, 1);
  await addMeasurement(db, { metric: 'weight', value: 77_500, localDate: '2026-11-15' }, 2);

  const s = await startSession(db, {
    activityTypeId: 'builtin:activity:weight-training',
    now: at('2026-11-10'),
    offsetMinutes: 0,
  });
  await addSessionExercise(db, s.id, BENCH);
  const [set] = (await getSessionDetail(db, s.id))!.exercises[0]!.sets;
  await updateSet(db, set!.id, { weightG: 82_500, reps: 3 });
  await setCompleted(db, set!.id, at('2026-11-10'));
  await finishSession(db, s.id, at('2026-11-10') + 60_000);

  const [lift, body] = await activeGoalProgress(db, '2026-11-18');
  expect(lift!.goal.scopeName).toBe('Barbell bench press');
  expect(lift!.progress).toMatchObject({ current: 82_500, achieved: true });
  expect(body!.progress).toMatchObject({ baseline: 80_000, current: 77_500, fraction: 0.5 });
});
