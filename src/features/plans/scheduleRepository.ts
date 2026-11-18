import { notifyChange } from '@/db/changes';
import type { Db } from '@/db/driver';
import { newId } from '@/lib/ids';
import { DEFAULT_REST_S, startSession, type Session } from '@/features/sessions';

import { getRoutine } from './routineRepository';

/**
 * Starts a session from a routine: the routine's name, exercises and targets are copied into
 * the session (so later routine edits never change it), with the target number of sets ready.
 */
export async function startFromRoutine(
  db: Db,
  routineId: string,
  options: { now: number; scheduledActivityId?: string; offsetMinutes?: number },
): Promise<Session> {
  const routine = await getRoutine(db, routineId);
  if (!routine || routine.archived) throw new Error('That routine is not available');

  const session = await db.transaction(async (tx) => {
    const started = await startSession(tx, {
      activityTypeId: routine.activityTypeId,
      now: options.now,
      offsetMinutes: options.offsetMinutes,
    });
    await tx.run(
      'UPDATE sessions SET title = ?, routine_id = ?, scheduled_activity_id = ? WHERE id = ?',
      [routine.name, routine.id, options.scheduledActivityId ?? null, started.id],
    );
    let position = 0;
    for (const item of routine.items) {
      if (!item.exerciseId || !item.exerciseName) continue;
      const exercise = await tx.get<{ load_mode: string; archived_at: number | null }>(
        'SELECT load_mode, archived_at FROM exercises WHERE id = ?',
        [item.exerciseId],
      );
      if (!exercise) continue;
      const sessionExerciseId = newId();
      await tx.run(
        `INSERT INTO session_exercises (id, session_id, exercise_id, position, exercise_name,
           target_rest_s, target_sets, target_reps_min, target_reps_max, target_hold_s)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          sessionExerciseId,
          started.id,
          item.exerciseId,
          position++,
          item.exerciseName,
          item.restS ?? DEFAULT_REST_S,
          item.targetSets,
          item.targetRepsMin,
          item.targetRepsMax,
          item.targetHoldS,
        ],
      );
      const sets = Math.max(1, item.targetSets ?? 1);
      for (let i = 0; i < sets; i++) {
        await tx.run(
          `INSERT INTO session_sets (id, session_exercise_id, position, set_kind, load_mode, weight_g, hold_s)
           VALUES (?, ?, ?, 'normal', ?, ?, ?)`,
          [newId(), sessionExerciseId, i, exercise.load_mode, item.targetWeightG, item.targetHoldS],
        );
      }
    }
    return started;
  });
  notifyChange(['sessions', 'scheduled_activities']);
  return { ...session, title: routine.name };
}
