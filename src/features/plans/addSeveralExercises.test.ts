import { createTestDb } from '@/db/testing/createTestDb';
import { addSessionExercises, getSessionDetail } from '@/features/sessions/sessionDetailRepository';
import { startSession } from '@/features/sessions/sessionRepository';

import { addExercisesToRoutine, createRoutine, getRoutine } from './routineRepository';

const BENCH = 'builtin:exercise:barbell-bench-press';
const SQUAT = 'builtin:exercise:barbell-back-squat';
const PLANK = 'builtin:exercise:plank';

async function routine(db: Awaited<ReturnType<typeof createTestDb>>, name: string) {
  const result = await createRoutine(
    db,
    { name, activityTypeId: 'builtin:activity:weight-training' },
    1,
  );
  if (!result.ok) throw new Error('routine not created');
  return result.id;
}

describe('adding several exercises at once', () => {
  test('to a session: in the order chosen, each with a first set', async () => {
    const db = await createTestDb();
    const s = await startSession(db, {
      activityTypeId: 'builtin:activity:weight-training',
      now: Date.now(),
    });
    await addSessionExercises(db, s.id, [SQUAT, BENCH]);
    const detail = await getSessionDetail(db, s.id);
    expect(detail!.exercises.map((e) => e.exerciseId)).toEqual([SQUAT, BENCH]);
    expect(detail!.exercises.map((e) => e.sets.length)).toEqual([1, 1]);
  });

  test('to a session: one unavailable exercise adds none of them', async () => {
    const db = await createTestDb();
    const s = await startSession(db, {
      activityTypeId: 'builtin:activity:weight-training',
      now: Date.now(),
    });
    await expect(addSessionExercises(db, s.id, [BENCH, 'no-such-exercise'])).rejects.toThrow(
      /not available/,
    );
    expect((await getSessionDetail(db, s.id))!.exercises).toEqual([]);
  });

  test('to a routine: in order, with starting targets by how each is measured', async () => {
    const db = await createTestDb();
    const id = await routine(db, 'Full body');
    await addExercisesToRoutine(db, id, [BENCH, PLANK]);
    const items = (await getRoutine(db, id))!.items;
    expect(items.map((i) => i.exerciseId)).toEqual([BENCH, PLANK]);
    expect(items[0]).toMatchObject({ targetSets: 3, targetRepsMin: 8, targetRepsMax: 12 });
    expect(items[1]).toMatchObject({ targetSets: 3, targetHoldS: 30 });
  });

  test('to a routine: all or none', async () => {
    const db = await createTestDb();
    const id = await routine(db, 'Legs');
    await expect(addExercisesToRoutine(db, id, [SQUAT, 'missing'])).rejects.toThrow();
    expect((await getRoutine(db, id))!.items).toEqual([]);
  });
});
