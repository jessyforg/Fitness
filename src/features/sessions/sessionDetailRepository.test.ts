import { createTestDb } from '@/db/testing/createTestDb';

import {
  addSessionExercise,
  addSet,
  getSessionDetail,
  previousPerformance,
  removeSessionExercise,
  removeSet,
  setCompleted,
  setRestTarget,
  updateCardio,
  updateSessionFields,
  updateSet,
} from './sessionDetailRepository';
import { discardSession, finishSession, startSession } from './sessionRepository';

const WEIGHTS = 'builtin:activity:weight-training';
const RUNNING = 'builtin:activity:running';
const BENCH = 'builtin:exercise:barbell-bench-press';
const SQUAT = 'builtin:exercise:barbell-back-squat';
const ASSISTED = 'builtin:exercise:assisted-pull-up';
const PLANK = 'builtin:exercise:plank';
const T0 = Date.UTC(2026, 10, 18, 7, 0);

async function strengthSession() {
  const db = await createTestDb();
  const session = await startSession(db, { activityTypeId: WEIGHTS, now: T0 });
  return { db, session };
}

describe('session detail', () => {
  test('describes the activity and starts empty', async () => {
    const { db, session } = await strengthSession();
    expect(await getSessionDetail(db, session.id)).toMatchObject({
      id: session.id,
      activityName: 'Weight training',
      trackingMode: 'strength',
      supportsDistance: false,
      intensity: null,
      exercises: [],
      cardio: null,
    });
  });

  test('returns null for an unknown session', async () => {
    const db = await createTestDb();
    expect(await getSessionDetail(db, 'missing')).toBeNull();
  });
});

describe('exercises', () => {
  test('adding one snapshots its name and load mode and adds one empty set', async () => {
    const { db, session } = await strengthSession();
    await addSessionExercise(db, session.id, BENCH);
    await addSessionExercise(db, session.id, ASSISTED);
    const detail = await getSessionDetail(db, session.id);
    expect(detail?.exercises.map((e) => [e.name, e.position, e.loadMode, e.measure])).toEqual([
      ['Barbell bench press', 0, 'external', 'reps_weight'],
      ['Assisted pull-up', 1, 'assisted', 'reps_weight'],
    ]);
    expect(detail?.exercises[0]?.sets).toEqual([
      expect.objectContaining({ position: 0, reps: null, weightG: null, completedAt: null }),
    ]);
    expect(detail?.exercises[0]?.mediaUri).toBe('workout-guide:bench-press');
  });

  test('removing one keeps positions contiguous', async () => {
    const { db, session } = await strengthSession();
    const a = await addSessionExercise(db, session.id, BENCH);
    await addSessionExercise(db, session.id, SQUAT);
    await addSessionExercise(db, session.id, PLANK);
    await removeSessionExercise(db, a);
    const detail = await getSessionDetail(db, session.id);
    expect(detail?.exercises.map((e) => [e.name, e.position])).toEqual([
      ['Barbell back squat', 0],
      ['Plank', 1],
    ]);
  });

  test('an archived exercise cannot be added', async () => {
    const { db, session } = await strengthSession();
    await db.run('UPDATE exercises SET archived_at = 1 WHERE id = ?', [SQUAT]);
    await expect(addSessionExercise(db, session.id, SQUAT)).rejects.toThrow(/not available/);
  });

  test('rest target can be changed', async () => {
    const { db, session } = await strengthSession();
    const id = await addSessionExercise(db, session.id, BENCH);
    expect((await getSessionDetail(db, session.id))?.exercises[0]?.targetRestS).toBe(90);
    await setRestTarget(db, id, 150);
    expect((await getSessionDetail(db, session.id))?.exercises[0]?.targetRestS).toBe(150);
  });
});

describe('sets', () => {
  test('a new set copies the previous set and starts incomplete', async () => {
    const { db, session } = await strengthSession();
    const ex = await addSessionExercise(db, session.id, BENCH);
    const first = (await getSessionDetail(db, session.id))!.exercises[0]!.sets[0]!.id;
    await updateSet(db, first, { reps: 8, weightG: 60_000 });
    await setCompleted(db, first, T0 + 60_000);
    await addSet(db, ex);
    const sets = (await getSessionDetail(db, session.id))!.exercises[0]!.sets;
    expect(sets.map((s) => [s.position, s.reps, s.weightG, s.completedAt])).toEqual([
      [0, 8, 60_000, T0 + 60_000],
      [1, 8, 60_000, null],
    ]);
  });

  test('values can be cleared, and invalid values are rejected', async () => {
    const { db, session } = await strengthSession();
    await addSessionExercise(db, session.id, BENCH);
    const set = (await getSessionDetail(db, session.id))!.exercises[0]!.sets[0]!.id;
    await updateSet(db, set, { reps: 5 });
    await updateSet(db, set, { reps: null });
    expect((await getSessionDetail(db, session.id))!.exercises[0]!.sets[0]!.reps).toBeNull();
    await expect(updateSet(db, set, { reps: -1 })).rejects.toThrow();
    await expect(updateSet(db, set, { weightG: 1.5 })).rejects.toThrow();
  });

  test('many quick edits keep the last value', async () => {
    const { db, session } = await strengthSession();
    await addSessionExercise(db, session.id, BENCH);
    const set = (await getSessionDetail(db, session.id))!.exercises[0]!.sets[0]!.id;
    await Promise.all(
      Array.from({ length: 20 }, (_, i) => updateSet(db, set, { weightG: (i + 1) * 1000 })),
    );
    expect((await getSessionDetail(db, session.id))!.exercises[0]!.sets[0]!.weightG).toBe(20_000);
  });

  test('completing can be undone', async () => {
    const { db, session } = await strengthSession();
    await addSessionExercise(db, session.id, BENCH);
    const set = (await getSessionDetail(db, session.id))!.exercises[0]!.sets[0]!.id;
    await setCompleted(db, set, T0);
    await setCompleted(db, set, null);
    expect((await getSessionDetail(db, session.id))!.exercises[0]!.sets[0]!.completedAt).toBeNull();
  });

  test('removing a set keeps positions contiguous', async () => {
    const { db, session } = await strengthSession();
    const ex = await addSessionExercise(db, session.id, BENCH);
    await addSet(db, ex);
    await addSet(db, ex);
    const sets = (await getSessionDetail(db, session.id))!.exercises[0]!.sets;
    await removeSet(db, sets[0]!.id);
    const after = (await getSessionDetail(db, session.id))!.exercises[0]!.sets;
    expect(after.map((s) => [s.id, s.position])).toEqual([
      [sets[1]!.id, 0],
      [sets[2]!.id, 1],
    ]);
  });
});

describe('a discarded session cannot be edited', () => {
  test('every write is refused after discarding', async () => {
    const { db, session } = await strengthSession();
    const ex = await addSessionExercise(db, session.id, BENCH);
    const set = (await getSessionDetail(db, session.id))!.exercises[0]!.sets[0]!.id;
    await discardSession(db, session.id, T0 + 60_000);
    const refused = /discarded/;
    await expect(addSessionExercise(db, session.id, SQUAT)).rejects.toThrow(refused);
    await expect(addSet(db, ex)).rejects.toThrow(refused);
    await expect(updateSet(db, set, { reps: 3 })).rejects.toThrow(refused);
    await expect(setCompleted(db, set, T0)).rejects.toThrow(refused);
    await expect(removeSet(db, set)).rejects.toThrow(refused);
    await expect(removeSessionExercise(db, ex)).rejects.toThrow(refused);
    await expect(updateSessionFields(db, session.id, { notes: 'x' })).rejects.toThrow(refused);
    await expect(updateCardio(db, session.id, { distanceM: 1 })).rejects.toThrow(refused);
  });
});

describe('cardio and session fields', () => {
  test('cardio details are created on first write and updated after', async () => {
    const db = await createTestDb();
    const s = await startSession(db, { activityTypeId: RUNNING, now: T0 });
    await updateCardio(db, s.id, { distanceM: 5000, environment: 'outdoor' });
    await updateCardio(db, s.id, { avgHrBpm: 150 });
    expect((await getSessionDetail(db, s.id))?.cardio).toEqual({
      distanceM: 5000,
      steps: null,
      avgHrBpm: 150,
      maxHrBpm: null,
      resistanceLevel: null,
      environment: 'outdoor',
      targetDurationS: null,
      targetDistanceM: null,
    });
    expect((await getSessionDetail(db, s.id))?.supportsDistance).toBe(true);
  });

  test('notes, intensity and a manual duration are saved; the manual duration is used on finish', async () => {
    const db = await createTestDb();
    const s = await startSession(db, { activityTypeId: RUNNING, now: T0 });
    await updateSessionFields(db, s.id, {
      notes: 'Easy run',
      intensity: 4,
      durationOverrideS: 1800,
    });
    expect(await getSessionDetail(db, s.id)).toMatchObject({
      notes: 'Easy run',
      intensity: 4,
      durationS: 1800,
    });
    const done = await finishSession(db, s.id, T0 + 5 * 60_000);
    expect(done.durationS).toBe(1800);
  });

  test('intensity must be 1–10', async () => {
    const db = await createTestDb();
    const s = await startSession(db, { activityTypeId: RUNNING, now: T0 });
    await expect(updateSessionFields(db, s.id, { intensity: 11 })).rejects.toThrow();
  });
});

describe('previousPerformance', () => {
  test('returns the completed sets from the latest earlier session with that exercise', async () => {
    const { db, session } = await strengthSession();
    await addSessionExercise(db, session.id, BENCH);
    const set = (await getSessionDetail(db, session.id))!.exercises[0]!.sets[0]!.id;
    await updateSet(db, set, { reps: 8, weightG: 60_000 });
    await setCompleted(db, set, T0 + 1000);
    await finishSession(db, session.id, T0 + 60_000);

    const next = await startSession(db, { activityTypeId: WEIGHTS, now: T0 + 86_400_000 });
    expect(await previousPerformance(db, BENCH, next.id)).toEqual([
      { reps: 8, weightG: 60_000, holdS: null, loadMode: 'external' },
    ]);
    expect(await previousPerformance(db, SQUAT, next.id)).toEqual([]);
  });

  test('ignores discarded sessions and incomplete sets', async () => {
    const { db, session } = await strengthSession();
    await addSessionExercise(db, session.id, BENCH);
    await finishSession(db, session.id, T0 + 1000); // the set was never completed
    const next = await startSession(db, { activityTypeId: WEIGHTS, now: T0 + 5000 });
    expect(await previousPerformance(db, BENCH, next.id)).toEqual([]);
  });
});

test('values outside what the fields allow are rejected by the repository too', async () => {
  const { db, session } = await strengthSession();
  await addSessionExercise(db, session.id, BENCH);
  const set = (await getSessionDetail(db, session.id))!.exercises[0]!.sets[0]!.id;
  await expect(updateSet(db, set, { reps: 1001 })).rejects.toThrow(/Reps/);
  await expect(updateSet(db, set, { weightG: 1_000_001 })).rejects.toThrow(/Weight/);
  await updateSet(db, set, { reps: 1000, weightG: 1_000_000 });
});
