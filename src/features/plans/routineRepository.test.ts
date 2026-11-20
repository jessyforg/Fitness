import { subscribeChanges } from '@/db/changes';
import { createTestDb } from '@/db/testing/createTestDb';
import { getSessionDetail } from '@/features/sessions/sessionDetailRepository';
import { finishSession } from '@/features/sessions/sessionRepository';

import {
  addRoutineItem,
  createRoutine,
  deleteRoutine,
  duplicateRoutine,
  getRoutine,
  listRoutines,
  moveRoutineItem,
  removeRoutineItem,
  updateRoutine,
  updateRoutineItem,
} from './routineRepository';
import { startFromRoutine } from './scheduleRepository';

const WEIGHTS = 'builtin:activity:weight-training';
const BENCH = 'builtin:exercise:barbell-bench-press';
const SQUAT = 'builtin:exercise:barbell-back-squat';
const ROW = 'builtin:exercise:barbell-row';
const T0 = Date.UTC(2026, 10, 18, 10, 0);

async function withRoutine() {
  const db = await createTestDb();
  const created = await createRoutine(db, { name: 'Push day', activityTypeId: WEIGHTS }, T0);
  if (!created.ok) throw new Error('setup');
  return { db, id: created.id };
}

describe('routines', () => {
  test('creates a routine and lists it with its activity', async () => {
    const { db, id } = await withRoutine();
    expect(await listRoutines(db)).toEqual([
      expect.objectContaining({
        id,
        name: 'Push day',
        activityName: 'Weight training',
        itemCount: 0,
      }),
    ]);
  });

  test.each([
    ['  ', 'Enter a name'],
    ['x'.repeat(61), 'Use 60 characters or fewer'],
  ])('rejects the name %p', async (name, message) => {
    const db = await createTestDb();
    expect(await createRoutine(db, { name, activityTypeId: WEIGHTS }, T0)).toEqual({
      ok: false,
      errors: { name: message },
    });
  });

  test('renames and announces changes', async () => {
    const { db, id } = await withRoutine();
    const changes: string[][] = [];
    const stop = subscribeChanges((t) => changes.push(t));
    await updateRoutine(db, id, { name: 'Push A' }, T0 + 1);
    stop();
    expect((await getRoutine(db, id))?.name).toBe('Push A');
    expect(changes).toEqual([['routines']]);
  });

  test('built-in routines cannot be edited or deleted, but can be duplicated', async () => {
    const db = await createTestDb();
    const builtin = 'builtin:routine:beginner-full-body-a';
    await expect(updateRoutine(db, builtin, { name: 'Mine' }, T0)).rejects.toThrow(/built-in/i);
    await expect(deleteRoutine(db, builtin, T0)).rejects.toThrow(/built-in/i);
    const copy = await duplicateRoutine(db, builtin, T0);
    const routine = await getRoutine(db, copy);
    expect(routine).toMatchObject({ name: 'Full Body A (copy)', isBuiltin: false });
    expect(routine?.items).toHaveLength(4);
  });
});

describe('items', () => {
  test('adds items with targets in order', async () => {
    const { db, id } = await withRoutine();
    await addRoutineItem(db, id, {
      exerciseId: BENCH,
      targetSets: 3,
      targetRepsMin: 8,
      targetRepsMax: 12,
      restS: 90,
    });
    await addRoutineItem(db, id, {
      exerciseId: SQUAT,
      targetSets: 3,
      targetRepsMin: 5,
      targetRepsMax: 5,
    });
    const routine = await getRoutine(db, id);
    expect(
      routine?.items.map((i) => [
        i.position,
        i.exerciseName,
        i.targetSets,
        i.targetRepsMin,
        i.targetRepsMax,
      ]),
    ).toEqual([
      [0, 'Barbell bench press', 3, 8, 12],
      [1, 'Barbell back squat', 3, 5, 5],
    ]);
  });

  test('rejects reps max below min and non-positive targets', async () => {
    const { db, id } = await withRoutine();
    await expect(
      addRoutineItem(db, id, {
        exerciseId: BENCH,
        targetSets: 3,
        targetRepsMin: 10,
        targetRepsMax: 8,
      }),
    ).rejects.toThrow(/reps/i);
    await expect(addRoutineItem(db, id, { exerciseId: BENCH, targetSets: 0 })).rejects.toThrow();
  });

  test('moving and removing keep positions contiguous', async () => {
    const { db, id } = await withRoutine();
    const a = await addRoutineItem(db, id, { exerciseId: BENCH, targetSets: 3 });
    await addRoutineItem(db, id, { exerciseId: SQUAT, targetSets: 3 });
    const c = await addRoutineItem(db, id, { exerciseId: ROW, targetSets: 3 });
    await moveRoutineItem(db, c, -1);
    await moveRoutineItem(db, a, -1); // already first: no change
    let names = (await getRoutine(db, id))!.items.map((i) => i.exerciseName);
    expect(names).toEqual(['Barbell bench press', 'Barbell row', 'Barbell back squat']);
    await removeRoutineItem(db, a);
    const items = (await getRoutine(db, id))!.items;
    names = items.map((i) => i.exerciseName);
    expect(names).toEqual(['Barbell row', 'Barbell back squat']);
    expect(items.map((i) => i.position)).toEqual([0, 1]);
  });

  test('updates an item', async () => {
    const { db, id } = await withRoutine();
    const item = await addRoutineItem(db, id, { exerciseId: BENCH, targetSets: 3 });
    await updateRoutineItem(db, item, { targetSets: 4, targetWeightG: 60_000 });
    expect((await getRoutine(db, id))!.items[0]).toMatchObject({
      targetSets: 4,
      targetWeightG: 60_000,
    });
  });
});

describe('history isolation', () => {
  test('editing or deleting a routine never changes a session started from it', async () => {
    const { db, id } = await withRoutine();
    await addRoutineItem(db, id, {
      exerciseId: BENCH,
      targetSets: 2,
      targetRepsMin: 8,
      targetRepsMax: 10,
    });
    const session = await startFromRoutine(db, id, { now: T0 });
    await finishSession(db, session.id, T0 + 60_000);

    await updateRoutine(db, id, { name: 'Renamed' }, T0 + 120_000);
    const item = (await getRoutine(db, id))!.items[0]!.id;
    await updateRoutineItem(db, item, { targetSets: 5 });
    await deleteRoutine(db, id, T0 + 180_000);

    const detail = await getSessionDetail(db, session.id);
    expect(detail?.title).toBe('Push day');
    expect(detail?.exercises[0]).toMatchObject({ name: 'Barbell bench press', targetSets: 2 });
    expect(await getRoutine(db, id)).toMatchObject({ archived: true }); // used, so archived
    expect(await listRoutines(db)).toEqual([]);
  });

  test('an unused routine is deleted outright', async () => {
    const { db, id } = await withRoutine();
    await deleteRoutine(db, id, T0);
    expect(await getRoutine(db, id)).toBeNull();
  });
});
