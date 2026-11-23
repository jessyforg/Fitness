import { createTestDb } from '@/db/testing/createTestDb';
import {
  addSessionExercise,
  getSessionDetail,
  removeSessionExercise,
  setSupersetNext,
} from '@/features/sessions/sessionDetailRepository';
import { startSession } from '@/features/sessions/sessionRepository';

import {
  addRoutineItem,
  createRoutine,
  duplicateRoutine,
  getRoutine,
  moveRoutineItem,
  removeRoutineItem,
  setRoutineItemSuperset,
} from './routineRepository';
import { startFromRoutine } from './scheduleRepository';

const WEIGHTS = 'builtin:activity:weight-training';
const BENCH = 'builtin:exercise:barbell-bench-press';
const ROW = 'builtin:exercise:barbell-row';
const SQUAT = 'builtin:exercise:barbell-back-squat';
const T0 = Date.UTC(2026, 10, 23, 10, 0);

describe('supersets in a workout', () => {
  async function workout() {
    const db = await createTestDb();
    const session = await startSession(db, { activityTypeId: WEIGHTS, now: T0 });
    const ids = [];
    for (const ex of [BENCH, ROW, SQUAT]) ids.push(await addSessionExercise(db, session.id, ex));
    const joined = async () =>
      (await getSessionDetail(db, session.id))!.exercises.map((e) => e.supersetNext);
    return { db, session, ids, joined };
  }

  test('new exercises are on their own; joining and leaving are saved', async () => {
    const { db, ids, joined } = await workout();
    expect(await joined()).toEqual([false, false, false]);
    await setSupersetNext(db, ids[0]!, true);
    expect(await joined()).toEqual([true, false, false]);
    await setSupersetNext(db, ids[0]!, false);
    expect(await joined()).toEqual([false, false, false]);
  });

  test('removing the last exercise of a superset ends it at the one before', async () => {
    const { db, ids, joined } = await workout();
    await setSupersetNext(db, ids[0]!, true);
    await removeSessionExercise(db, ids[1]!);
    expect(await joined()).toEqual([false, false]);
  });

  test('removing a middle exercise keeps the rest of the superset together', async () => {
    const { db, ids, joined } = await workout();
    await setSupersetNext(db, ids[0]!, true);
    await setSupersetNext(db, ids[1]!, true);
    await removeSessionExercise(db, ids[1]!);
    expect(await joined()).toEqual([true, false]);
  });
});

describe('supersets in a routine', () => {
  async function routine() {
    const db = await createTestDb();
    const created = await createRoutine(db, { name: 'Upper', activityTypeId: WEIGHTS }, T0);
    if (!created.ok) throw new Error('setup');
    const items = [];
    for (const ex of [BENCH, ROW, SQUAT]) {
      items.push(await addRoutineItem(db, created.id, { exerciseId: ex, targetSets: 2 }));
    }
    const joined = async (id = created.id) =>
      (await getRoutine(db, id))!.items.map((i) => i.supersetNext);
    return { db, id: created.id, items, joined };
  }

  test('a routine superset carries into the workout started from it', async () => {
    const { db, id, items } = await routine();
    await setRoutineItemSuperset(db, items[0]!, true);
    const session = await startFromRoutine(db, id, { now: T0 });
    const detail = await getSessionDetail(db, session.id);
    expect(detail!.exercises.map((e) => [e.name, e.supersetNext])).toEqual([
      ['Barbell bench press', true],
      ['Barbell row', false],
      ['Barbell back squat', false],
    ]);
  });

  test('duplicating keeps supersets; the flag moves with its item when reordered', async () => {
    const { db, id, items, joined } = await routine();
    await setRoutineItemSuperset(db, items[0]!, true);
    const copy = await duplicateRoutine(db, id, T0 + 1);
    expect(await joined(copy)).toEqual([true, false, false]);
    await moveRoutineItem(db, items[0]!, 1);
    expect(await joined()).toEqual([false, true, false]);
  });

  test('removing the last item of a superset ends it', async () => {
    const { db, items, joined } = await routine();
    await setRoutineItemSuperset(db, items[0]!, true);
    await removeRoutineItem(db, items[1]!);
    expect(await joined()).toEqual([false, false]);
  });
});
