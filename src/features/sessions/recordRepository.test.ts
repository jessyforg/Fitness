import { createTestDb } from '@/db/testing/createTestDb';
import {
  listScheduled,
  scheduleRoutine,
  startScheduled,
} from '@/features/plans/scheduleRepository';

import { currentRecords, recentRecords, recordsForSession } from './recordRepository';
import {
  addSessionExercise,
  addSet,
  getSessionDetail,
  removeSessionExercise,
  removeSet,
  setCompleted,
  updateCardio,
  updateSessionFields,
  updateSet,
} from './sessionDetailRepository';
import {
  deleteSessionFromHistory,
  discardSession,
  finishSession,
  startSession,
} from './sessionRepository';

const WEIGHTS = 'builtin:activity:weight-training';
const RUNNING = 'builtin:activity:running';
const BENCH = 'builtin:exercise:barbell-bench-press';
const DAY = 86_400_000;
const T0 = Date.UTC(2026, 10, 1, 8, 0);

type Db = Awaited<ReturnType<typeof createTestDb>>;

/** Finishes a bench session on day `day` with one set of `weightKg` × `reps`. */
async function benchSession(db: Db, day: number, weightKg: number, reps = 5) {
  const s = await startSession(db, { activityTypeId: WEIGHTS, now: T0 + day * DAY });
  await addSessionExercise(db, s.id, BENCH);
  const [set] = (await getSessionDetail(db, s.id))!.exercises[0]!.sets;
  await updateSet(db, set!.id, { weightG: weightKg * 1000, reps });
  await setCompleted(db, set!.id, T0 + day * DAY + 60_000);
  await finishSession(db, s.id, T0 + day * DAY + 120_000);
  return { id: s.id, setId: set!.id };
}

const best = async (db: Db, kind: string) =>
  (await currentRecords(db, BENCH)).find((r) => r.kind === kind)?.value ?? null;

describe('records follow history', () => {
  test('finishing a session with a heavier set creates a record', async () => {
    const db = await createTestDb();
    const first = await benchSession(db, 0, 60);
    const second = await benchSession(db, 1, 65);
    expect(await best(db, 'max_weight')).toBe(65_000);
    expect((await recordsForSession(db, second.id)).map((r) => r.kind)).toEqual(
      expect.arrayContaining(['max_weight', 'est_1rm', 'max_set_volume']),
    );
    expect(await recordsForSession(db, first.id)).toHaveLength(3); // first-ever bests
  });

  test('editing a finished set down removes its record and restores the earlier best', async () => {
    const db = await createTestDb();
    await benchSession(db, 0, 60);
    const second = await benchSession(db, 1, 65);
    await updateSet(db, second.setId, { weightG: 55_000 });
    expect(await best(db, 'max_weight')).toBe(60_000);
    expect(await recordsForSession(db, second.id)).toEqual([]);
  });

  test('deleting a session with a record restores the earlier best', async () => {
    const db = await createTestDb();
    await benchSession(db, 0, 60);
    const second = await benchSession(db, 1, 65);
    await deleteSessionFromHistory(db, second.id, T0 + 10 * DAY);
    expect(await best(db, 'max_weight')).toBe(60_000);
    expect((await getSessionDetail(db, second.id))?.status).toBe('discarded');
  });

  test('a tie is not a new record', async () => {
    const db = await createTestDb();
    await benchSession(db, 0, 60);
    const again = await benchSession(db, 1, 60);
    expect((await recordsForSession(db, again.id)).map((r) => r.kind)).not.toContain('max_weight');
  });

  test('in-progress and discarded sessions never count', async () => {
    const db = await createTestDb();
    await benchSession(db, 0, 60);
    const s = await startSession(db, { activityTypeId: WEIGHTS, now: T0 + 2 * DAY });
    await addSessionExercise(db, s.id, BENCH);
    const [set] = (await getSessionDetail(db, s.id))!.exercises[0]!.sets;
    await updateSet(db, set!.id, { weightG: 200_000, reps: 1 });
    await setCompleted(db, set!.id, T0 + 2 * DAY);
    expect(await best(db, 'max_weight')).toBe(60_000);
    await discardSession(db, s.id, T0 + 2 * DAY + 1);
    expect(await best(db, 'max_weight')).toBe(60_000);
  });

  test('cardio records come from distance and the session duration, and follow edits', async () => {
    const db = await createTestDb();
    const s = await startSession(db, { activityTypeId: RUNNING, now: T0 });
    await updateCardio(db, s.id, { distanceM: 5000 });
    await updateSessionFields(db, s.id, { durationOverrideS: 1500 });
    await finishSession(db, s.id, T0 + 1_600_000);
    expect((await recordsForSession(db, s.id)).map((r) => [r.kind, r.value])).toEqual(
      expect.arrayContaining([
        ['longest_distance', 5000],
        ['longest_duration', 1500],
        ['best_pace', 300],
      ]),
    );
    await updateCardio(db, s.id, { distanceM: 6000 }); // edited after finishing
    expect(
      (await recordsForSession(db, s.id)).find((r) => r.kind === 'longest_distance')?.value,
    ).toBe(6000);
  });

  test('a session deleted from history no longer completes its planned day', async () => {
    const db = await createTestDb();
    const planId = await scheduleRoutine(db, 'builtin:routine:mobility-flow', '2026-11-01');
    const session = await startScheduled(db, planId, T0);
    await finishSession(db, session.id, T0 + 60_000);
    await deleteSessionFromHistory(db, session.id, T0 + 120_000);
    expect(await listScheduled(db, '2026-11-01', '2026-11-01')).toEqual([
      expect.objectContaining({ id: planId, status: 'planned', sessionId: null }),
    ]);
  });

  test('a set ticked while editing a finished session is dated within the session', async () => {
    const db = await createTestDb();
    const first = await benchSession(db, 0, 60);
    await setCompleted(db, first.setId, null);
    await setCompleted(db, first.setId, T0 + 30 * DAY);
    const set = (await getSessionDetail(db, first.id))!.exercises[0]!.sets[0]!;
    expect(set.completedAt).toBe(T0 + 120_000);
    expect(await best(db, 'max_weight')).toBe(60_000);
  });

  test('clearing the duration of a finished session falls back to start-to-end time', async () => {
    const db = await createTestDb();
    const s = await startSession(db, { activityTypeId: RUNNING, now: T0 });
    await finishSession(db, s.id, T0 + 1_200_000);
    await updateSessionFields(db, s.id, { durationOverrideS: 600 });
    expect((await getSessionDetail(db, s.id))!.durationS).toBe(600);
    await updateSessionFields(db, s.id, { durationOverrideS: null });
    expect((await getSessionDetail(db, s.id))!.durationS).toBe(1200);
  });

  test('removing a record set, or its exercise, from a finished session restores the earlier best', async () => {
    const db = await createTestDb();
    await benchSession(db, 0, 60);
    const second = await benchSession(db, 1, 65);
    await addSet(db, (await getSessionDetail(db, second.id))!.exercises[0]!.id);
    await removeSet(db, second.setId);
    expect(await best(db, 'max_weight')).toBe(60_000);

    const third = await benchSession(db, 2, 70);
    expect(await best(db, 'max_weight')).toBe(70_000);
    await removeSessionExercise(db, (await getSessionDetail(db, third.id))!.exercises[0]!.id);
    expect(await best(db, 'max_weight')).toBe(60_000);
    expect(await recordsForSession(db, third.id)).toEqual([]);
  });

  test('recent records: newest first, from a given time', async () => {
    const db = await createTestDb();
    await benchSession(db, 0, 60);
    await benchSession(db, 5, 65);
    const recent = await recentRecords(db, T0 + 2 * DAY, 10);
    expect(recent.map((r) => r.kind)).toEqual(
      expect.arrayContaining(['max_weight', 'est_1rm', 'max_set_volume']),
    );
    expect(recent.every((r) => r.achievedAt >= T0 + 2 * DAY)).toBe(true);
    expect(await recentRecords(db, T0 + 30 * DAY, 10)).toEqual([]);
  });
});
