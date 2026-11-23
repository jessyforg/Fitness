import { notifyChange } from '@/db/changes';
import type { Db } from '@/db/driver';
import { isLocalDate } from '@/domain/dates';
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
      if (!item.exerciseId || !item.exerciseName) {
        // A duration or distance target (cardio routines) belongs to the whole session.
        if (item.targetDurationS !== null || item.targetDistanceM !== null) {
          await tx.run('INSERT OR IGNORE INTO cardio_details (session_id) VALUES (?)', [
            started.id,
          ]);
          await tx.run(
            `UPDATE cardio_details SET target_duration_s = COALESCE(target_duration_s, ?),
               target_distance_m = COALESCE(target_distance_m, ?) WHERE session_id = ?`,
            [item.targetDurationS, item.targetDistanceM, started.id],
          );
        }
        continue;
      }
      const exercise = await tx.get<{ load_mode: string; archived_at: number | null }>(
        'SELECT load_mode, archived_at FROM exercises WHERE id = ?',
        [item.exerciseId],
      );
      // Archived exercises are no longer offered; the rest of the routine still starts.
      if (!exercise || exercise.archived_at !== null) continue;
      const sessionExerciseId = newId();
      await tx.run(
        `INSERT INTO session_exercises (id, session_id, exercise_id, position, exercise_name,
           target_rest_s, target_sets, target_reps_min, target_reps_max, target_hold_s, superset_next)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
          item.supersetNext ? 1 : 0,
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

export type ScheduledActivity = {
  id: string;
  localDate: string;
  status: 'planned' | 'completed' | 'skipped';
  routineId: string | null;
  routineName: string;
  activityName: string;
  sessionId: string | null;
};

/** Plans a routine on a calendar day. */
export async function scheduleRoutine(
  db: Db,
  routineId: string,
  localDate: string,
): Promise<string> {
  if (!isLocalDate(localDate)) throw new RangeError(`Not a calendar date: ${localDate}`);
  const id = newId();
  await db.transaction(async (tx) => {
    const routine = await tx.get<{ activity_type_id: string }>(
      'SELECT activity_type_id FROM routines WHERE id = ? AND archived_at IS NULL',
      [routineId],
    );
    if (!routine) throw new Error('That routine is not available');
    const existing = await tx.get(
      "SELECT 1 FROM scheduled_activities WHERE routine_id = ? AND local_date = ? AND status = 'planned'",
      [routineId, localDate],
    );
    if (existing) throw new Error('Already planned for that day');
    await tx.run(
      `INSERT INTO scheduled_activities (id, local_date, routine_id, activity_type_id, status)
       VALUES (?, ?, ?, ?, 'planned')`,
      [id, localDate, routineId, routine.activity_type_id],
    );
  });
  notifyChange(['scheduled_activities']);
  return id;
}

/** Removes a planned day. Completed days are history and stay. */
export async function removeScheduled(db: Db, id: string): Promise<void> {
  await db.run("DELETE FROM scheduled_activities WHERE id = ? AND status = 'planned'", [id]);
  notifyChange(['scheduled_activities']);
}

export async function listScheduled(
  db: Db,
  from: string,
  to: string,
): Promise<ScheduledActivity[]> {
  const rows = await db.all<{
    id: string;
    local_date: string;
    status: ScheduledActivity['status'];
    routine_id: string | null;
    routine_name: string | null;
    activity_name: string;
    session_id: string | null;
  }>(
    `SELECT s.id, s.local_date, s.status, s.routine_id, r.name AS routine_name,
            t.name AS activity_name, s.session_id
     FROM scheduled_activities s
     LEFT JOIN routines r ON r.id = s.routine_id
     JOIN activity_types t ON t.id = COALESCE(s.activity_type_id, r.activity_type_id)
     WHERE s.local_date BETWEEN ? AND ?
     ORDER BY s.local_date, s.rowid`,
    [from, to],
  );
  return rows.map((r) => ({
    id: r.id,
    localDate: r.local_date,
    status: r.status,
    routineId: r.routine_id,
    routineName: r.routine_name ?? r.activity_name,
    activityName: r.activity_name,
    sessionId: r.session_id,
  }));
}

/** Starts the session for a planned day; finishing it marks the day completed. */
export async function startScheduled(db: Db, id: string, now: number): Promise<Session> {
  const row = await db.get<{ routine_id: string | null; status: string }>(
    'SELECT routine_id, status FROM scheduled_activities WHERE id = ?',
    [id],
  );
  if (!row || !row.routine_id) throw new Error('That plan is not available');
  if (row.status !== 'planned') throw new Error('That plan was already done');
  return startFromRoutine(db, row.routine_id, { now, scheduledActivityId: id });
}
