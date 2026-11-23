import { notifyChange } from '@/db/changes';
import type { Db, SqlValue } from '@/db/driver';
import type { Equipment, ExerciseMeasure, TrackingMode } from '@/domain/catalog';
import type { LoadMode } from '@/domain/loadMode';
import { newId } from '@/lib/ids';

import { rebuildForSession } from './recordRepository';

import type {
  CardioDetails,
  PreviousSet,
  SessionDetail,
  SessionExercise,
  SessionSet,
  SetPatch,
} from './types';

/** Rest between sets, in seconds, when the user has not chosen one. */
export const DEFAULT_REST_S = 90;

// ---- reading ------------------------------------------------------------------------------

type DetailRow = {
  id: string;
  activity_type_id: string;
  status: SessionDetail['status'];
  title: string;
  started_at: number;
  ended_at: number | null;
  local_date: string;
  duration_s: number | null;
  notes: string | null;
  intensity: number | null;
  activity_name: string;
  supports_distance: number;
  tracking_mode: TrackingMode;
  category_key: string;
};

type ExerciseRow = {
  id: string;
  exercise_id: string;
  exercise_name: string;
  position: number;
  target_rest_s: number | null;
  measure: ExerciseMeasure;
  load_mode: LoadMode;
  media_uri: string | null;
  equipment: Equipment;
  superset_next: number;
  target_sets: number | null;
  target_reps_min: number | null;
  target_reps_max: number | null;
  target_hold_s: number | null;
};

type SetRow = {
  id: string;
  session_exercise_id: string;
  position: number;
  set_kind: 'normal' | 'warmup';
  load_mode: LoadMode;
  reps: number | null;
  weight_g: number | null;
  hold_s: number | null;
  round_no: number | null;
  completed_at: number | null;
};

type CardioRow = {
  distance_m: number | null;
  steps: number | null;
  avg_hr_bpm: number | null;
  max_hr_bpm: number | null;
  resistance_level: number | null;
  environment: 'indoor' | 'outdoor' | null;
  target_duration_s: number | null;
  target_distance_m: number | null;
};

export async function getSessionDetail(db: Db, id: string): Promise<SessionDetail | null> {
  const row = await db.get<DetailRow>(
    `SELECT s.id, s.activity_type_id, s.status, s.title, s.started_at, s.ended_at, s.local_date,
            s.duration_s, s.notes, s.intensity, t.name AS activity_name, t.supports_distance,
            c.tracking_mode, c.key AS category_key
     FROM sessions s
     JOIN activity_types t ON t.id = s.activity_type_id
     JOIN activity_categories c ON c.id = t.category_id
     WHERE s.id = ?`,
    [id],
  );
  if (!row) return null;

  const exerciseRows = await db.all<ExerciseRow>(
    `SELECT se.id, se.exercise_id, se.exercise_name, se.position, se.target_rest_s,
            e.measure, e.load_mode, e.media_uri, e.equipment, se.superset_next, se.target_sets, se.target_reps_min,
            se.target_reps_max, se.target_hold_s
     FROM session_exercises se JOIN exercises e ON e.id = se.exercise_id
     WHERE se.session_id = ? ORDER BY se.position`,
    [id],
  );
  const setRows = await db.all<SetRow>(
    `SELECT ss.id, ss.session_exercise_id, ss.position, ss.set_kind, ss.load_mode, ss.reps,
            ss.weight_g, ss.hold_s, ss.round_no, ss.completed_at
     FROM session_sets ss JOIN session_exercises se ON se.id = ss.session_exercise_id
     WHERE se.session_id = ? ORDER BY ss.position`,
    [id],
  );
  const cardio = await db.get<CardioRow>(
    `SELECT distance_m, steps, avg_hr_bpm, max_hr_bpm, resistance_level, environment,
            target_duration_s, target_distance_m
     FROM cardio_details WHERE session_id = ?`,
    [id],
  );

  const interval = await db.get<{
    rounds_planned: number | null;
    work_s: number | null;
    rest_s: number | null;
    rounds_completed: number;
    timer_started_at: number | null;
    paused_at: number | null;
    paused_ms: number;
    skipped_ms: number;
  }>(
    `SELECT rounds_planned, work_s, rest_s, rounds_completed, timer_started_at, paused_at,
            paused_ms, skipped_ms
     FROM interval_details WHERE session_id = ?`,
    [id],
  );
  const metricRows = await db.all<{
    metric_id: string;
    key: string;
    name: string;
    unit: string | null;
    value: number;
  }>(
    `SELECT sm.metric_id, md.key, md.name, md.unit, sm.value
     FROM session_metrics sm JOIN metric_definitions md ON md.id = sm.metric_id
     WHERE sm.session_id = ? ORDER BY md.name`,
    [id],
  );

  const toSet = (s: SetRow): SessionSet => ({
    id: s.id,
    position: s.position,
    setKind: s.set_kind,
    loadMode: s.load_mode,
    reps: s.reps,
    weightG: s.weight_g,
    holdS: s.hold_s,
    roundNo: s.round_no,
    completedAt: s.completed_at,
  });
  const exercises: SessionExercise[] = exerciseRows.map((e) => ({
    id: e.id,
    exerciseId: e.exercise_id,
    name: e.exercise_name,
    position: e.position,
    targetRestS: e.target_rest_s ?? DEFAULT_REST_S,
    measure: e.measure,
    loadMode: e.load_mode,
    mediaUri: e.media_uri,
    equipment: e.equipment,
    supersetNext: e.superset_next === 1,
    targetSets: e.target_sets,
    targetRepsMin: e.target_reps_min,
    targetRepsMax: e.target_reps_max,
    targetHoldS: e.target_hold_s,
    sets: setRows.filter((s) => s.session_exercise_id === e.id).map(toSet),
  }));

  return {
    id: row.id,
    activityTypeId: row.activity_type_id,
    status: row.status,
    title: row.title,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    localDate: row.local_date,
    durationS: row.duration_s,
    notes: row.notes,
    intensity: row.intensity,
    activityName: row.activity_name,
    supportsDistance: row.supports_distance === 1,
    trackingMode: row.tracking_mode,
    categoryKey: row.category_key,
    exercises,
    cardio: cardio
      ? {
          distanceM: cardio.distance_m,
          steps: cardio.steps,
          avgHrBpm: cardio.avg_hr_bpm,
          maxHrBpm: cardio.max_hr_bpm,
          resistanceLevel: cardio.resistance_level,
          environment: cardio.environment,
          targetDurationS: cardio.target_duration_s,
          targetDistanceM: cardio.target_distance_m,
        }
      : null,
    intervals:
      interval &&
      interval.rounds_planned !== null &&
      interval.work_s !== null &&
      interval.rest_s !== null
        ? {
            rounds: interval.rounds_planned,
            workS: interval.work_s,
            restS: interval.rest_s,
            roundsCompleted: interval.rounds_completed,
            timer: {
              startedAt: interval.timer_started_at,
              pausedAt: interval.paused_at,
              pausedMs: interval.paused_ms,
              skippedMs: interval.skipped_ms,
            },
          }
        : null,
    metrics: metricRows.map((m) => ({
      metricId: m.metric_id,
      key: m.key,
      name: m.name,
      unit: m.unit,
      value: m.value,
    })),
  };
}

/** Completed sets from the most recent earlier completed session that used this exercise. */
export async function previousPerformance(
  db: Db,
  exerciseId: string,
  beforeSessionId: string,
): Promise<PreviousSet[]> {
  const last = await db.get<{ id: string }>(
    `SELECT se.id FROM session_exercises se JOIN sessions s ON s.id = se.session_id
     WHERE se.exercise_id = ? AND s.status = 'completed' AND s.id <> ?
       AND EXISTS (SELECT 1 FROM session_sets ss
                   WHERE ss.session_exercise_id = se.id AND ss.completed_at IS NOT NULL
                     AND ss.round_no IS NULL)
     ORDER BY s.started_at DESC, se.position DESC LIMIT 1`,
    [exerciseId, beforeSessionId],
  );
  if (!last) return [];
  const rows = await db.all<{
    reps: number | null;
    weight_g: number | null;
    hold_s: number | null;
    load_mode: LoadMode;
  }>(
    `SELECT reps, weight_g, hold_s, load_mode FROM session_sets
     WHERE session_exercise_id = ? AND completed_at IS NOT NULL AND round_no IS NULL
     ORDER BY position`,
    [last.id],
  );
  return rows.map((r) => ({
    reps: r.reps,
    weightG: r.weight_g,
    holdS: r.hold_s,
    loadMode: r.load_mode,
  }));
}

// ---- writing ------------------------------------------------------------------------------

export async function requireInProgress(tx: Db, sessionId: string): Promise<void> {
  const row = await tx.get<{ status: string }>('SELECT status FROM sessions WHERE id = ?', [
    sessionId,
  ]);
  if (!row) throw new Error(`Session ${sessionId} not found`);
  if (row.status !== 'in_progress') throw new Error('Only a session in progress can be changed');
}

/** In progress or finished; a discarded session cannot be changed. */
export async function requireEditable(tx: Db, sessionId: string): Promise<void> {
  const row = await tx.get<{ status: string }>('SELECT status FROM sessions WHERE id = ?', [
    sessionId,
  ]);
  if (!row) throw new Error(`Session ${sessionId} not found`);
  if (row.status === 'discarded') throw new Error('A discarded session cannot be changed');
}

export async function sessionOfExercise(tx: Db, sessionExerciseId: string): Promise<string> {
  const row = await tx.get<{ session_id: string }>(
    'SELECT session_id FROM session_exercises WHERE id = ?',
    [sessionExerciseId],
  );
  if (!row) throw new Error(`Session exercise ${sessionExerciseId} not found`);
  await requireEditable(tx, row.session_id);
  return row.session_id;
}

async function exerciseOfSet(
  tx: Db,
  setId: string,
): Promise<{ sessionExerciseId: string; sessionId: string }> {
  const row = await tx.get<{ session_exercise_id: string }>(
    'SELECT session_exercise_id FROM session_sets WHERE id = ?',
    [setId],
  );
  if (!row) throw new Error(`Set ${setId} not found`);
  const sessionId = await sessionOfExercise(tx, row.session_exercise_id);
  return { sessionExerciseId: row.session_exercise_id, sessionId };
}

/** After an edit to a finished session, its records are rebuilt in the same transaction. */
async function refreshRecords(tx: Db, sessionId: string, extraExerciseIds: string[] = []) {
  const row = await tx.get<{ status: string }>('SELECT status FROM sessions WHERE id = ?', [
    sessionId,
  ]);
  if (row?.status === 'completed') await rebuildForSession(tx, sessionId, extraExerciseIds);
}

/** Runs a session write in a transaction and announces it. */
async function write<T>(db: Db, fn: (tx: Db) => Promise<T>): Promise<T> {
  const result = await db.transaction(fn);
  notifyChange(['sessions']);
  return result;
}

function checkCount(name: string, value: number | null | undefined, max = Number.MAX_SAFE_INTEGER) {
  if (value === null || value === undefined) return;
  if (!Number.isInteger(value) || value < 0 || value > max) {
    throw new RangeError(`${name} must be a whole number from 0 to ${max}`);
  }
}

export async function addSessionExercise(
  db: Db,
  sessionId: string,
  exerciseId: string,
): Promise<string> {
  return write(db, async (tx) => {
    await requireEditable(tx, sessionId);
    const exercise = await tx.get<{ name: string; load_mode: LoadMode }>(
      'SELECT name, load_mode FROM exercises WHERE id = ? AND archived_at IS NULL',
      [exerciseId],
    );
    if (!exercise) throw new Error('That exercise is not available');
    const { n } = (await tx.get<{ n: number }>(
      'SELECT COUNT(*) AS n FROM session_exercises WHERE session_id = ?',
      [sessionId],
    ))!;
    const id = newId();
    await tx.run(
      `INSERT INTO session_exercises (id, session_id, exercise_id, position, exercise_name, target_rest_s)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [id, sessionId, exerciseId, n, exercise.name, DEFAULT_REST_S],
    );
    await tx.run(
      `INSERT INTO session_sets (id, session_exercise_id, position, set_kind, load_mode)
       VALUES (?, ?, 0, 'normal', ?)`,
      [newId(), id, exercise.load_mode],
    );
    return id;
  });
}

/** Adds several exercises in the order given, all or none. Returns the new session exercise ids. */
export async function addSessionExercises(
  db: Db,
  sessionId: string,
  exerciseIds: string[],
): Promise<string[]> {
  return write(db, async (tx) => {
    const ids: string[] = [];
    for (const exerciseId of exerciseIds)
      ids.push(await addSessionExercise(tx, sessionId, exerciseId));
    return ids;
  });
}

export async function removeSessionExercise(db: Db, sessionExerciseId: string): Promise<void> {
  await write(db, async (tx) => {
    const sessionId = await sessionOfExercise(tx, sessionExerciseId);
    const removed = await tx.get<{ exercise_id: string; position: number; superset_next: number }>(
      'SELECT exercise_id, position, superset_next FROM session_exercises WHERE id = ?',
      [sessionExerciseId],
    );
    // Removing the last exercise of a superset ends the superset at the one before it.
    if (removed && removed.superset_next === 0) {
      await tx.run(
        'UPDATE session_exercises SET superset_next = 0 WHERE session_id = ? AND position = ?',
        [sessionId, removed.position - 1],
      );
    }
    await tx.run('DELETE FROM session_exercises WHERE id = ?', [sessionExerciseId]);
    const rest = await tx.all<{ id: string }>(
      'SELECT id FROM session_exercises WHERE session_id = ? ORDER BY position',
      [sessionId],
    );
    for (const [position, row] of rest.entries()) {
      await tx.run('UPDATE session_exercises SET position = ? WHERE id = ?', [position, row.id]);
    }
    await refreshRecords(tx, sessionId, removed ? [removed.exercise_id] : []);
  });
}

/** Joins an exercise to the next one in a superset, or takes it out. */
export async function setSupersetNext(
  db: Db,
  sessionExerciseId: string,
  joined: boolean,
): Promise<void> {
  await write(db, async (tx) => {
    await sessionOfExercise(tx, sessionExerciseId);
    await tx.run('UPDATE session_exercises SET superset_next = ? WHERE id = ?', [
      joined ? 1 : 0,
      sessionExerciseId,
    ]);
  });
}

export async function setRestTarget(
  db: Db,
  sessionExerciseId: string,
  seconds: number,
): Promise<void> {
  checkCount('Rest', seconds, 3600);
  await write(db, async (tx) => {
    await sessionOfExercise(tx, sessionExerciseId);
    await tx.run('UPDATE session_exercises SET target_rest_s = ? WHERE id = ?', [
      seconds,
      sessionExerciseId,
    ]);
  });
}

/** Adds a set that copies the previous set's values, ready to be adjusted and completed. */
export async function addSet(db: Db, sessionExerciseId: string): Promise<string> {
  return write(db, async (tx) => {
    const sessionId = await sessionOfExercise(tx, sessionExerciseId);
    const last = await tx.get<SetRow>(
      `SELECT * FROM session_sets WHERE session_exercise_id = ? ORDER BY position DESC LIMIT 1`,
      [sessionExerciseId],
    );
    const loadMode =
      last?.load_mode ??
      (await tx.get<{ load_mode: LoadMode }>(
        `SELECT e.load_mode FROM session_exercises se JOIN exercises e ON e.id = se.exercise_id
         WHERE se.id = ?`,
        [sessionExerciseId],
      ))!.load_mode;
    const id = newId();
    await tx.run(
      `INSERT INTO session_sets (id, session_exercise_id, position, set_kind, load_mode, reps, weight_g, hold_s)
       VALUES (?, ?, ?, 'normal', ?, ?, ?, ?)`,
      [
        id,
        sessionExerciseId,
        last ? last.position + 1 : 0,
        loadMode,
        last?.reps ?? null,
        last?.weight_g ?? null,
        last?.hold_s ?? null,
      ],
    );
    await refreshRecords(tx, sessionId);
    return id;
  });
}

/**
 * Inserts warm-up sets after any warm-ups already there and before the working sets, in one
 * write. Their load mode follows the exercise's sets.
 */
export async function addWarmupSets(
  db: Db,
  sessionExerciseId: string,
  sets: { weightG: number; reps: number }[],
): Promise<void> {
  if (sets.length === 0) return;
  for (const set of sets) {
    checkCount('Reps', set.reps, 1000);
    checkCount('Weight', set.weightG, 1_000_000);
  }
  await write(db, async (tx) => {
    const sessionId = await sessionOfExercise(tx, sessionExerciseId);
    const existing = await tx.all<SetRow>(
      'SELECT * FROM session_sets WHERE session_exercise_id = ? ORDER BY position',
      [sessionExerciseId],
    );
    const loadMode =
      existing[0]?.load_mode ??
      (await tx.get<{ load_mode: LoadMode }>(
        `SELECT e.load_mode FROM session_exercises se JOIN exercises e ON e.id = se.exercise_id
         WHERE se.id = ?`,
        [sessionExerciseId],
      ))!.load_mode;
    // New warm-ups go after the leading warm-ups.
    let at = 0;
    while (existing[at]?.set_kind === 'warmup') at += 1;
    const insertAt = existing[at]?.position ?? (existing.at(-1)?.position ?? -1) + 1;
    await tx.run(
      'UPDATE session_sets SET position = position + ? WHERE session_exercise_id = ? AND position >= ?',
      [sets.length, sessionExerciseId, insertAt],
    );
    for (const [i, set] of sets.entries()) {
      await tx.run(
        `INSERT INTO session_sets (id, session_exercise_id, position, set_kind, load_mode, reps, weight_g)
         VALUES (?, ?, ?, 'warmup', ?, ?, ?)`,
        [newId(), sessionExerciseId, insertAt + i, loadMode, set.reps, set.weightG],
      );
    }
    await refreshRecords(tx, sessionId);
  });
}

export async function updateSet(db: Db, setId: string, patch: SetPatch): Promise<void> {
  checkCount('Reps', patch.reps, 1000);
  checkCount('Weight', patch.weightG, 1_000_000); // 1000 kg
  checkCount('Hold', patch.holdS, 86_400);
  const columns: [string, SqlValue][] = [];
  if (patch.reps !== undefined) columns.push(['reps', patch.reps]);
  if (patch.weightG !== undefined) columns.push(['weight_g', patch.weightG]);
  if (patch.holdS !== undefined) columns.push(['hold_s', patch.holdS]);
  if (patch.setKind !== undefined) columns.push(['set_kind', patch.setKind]);
  if (columns.length === 0) return;
  await write(db, async (tx) => {
    const { sessionId } = await exerciseOfSet(tx, setId);
    await tx.run(
      `UPDATE session_sets SET ${columns.map(([c]) => `${c} = ?`).join(', ')} WHERE id = ?`,
      [...columns.map(([, v]) => v), setId],
    );
    await refreshRecords(tx, sessionId);
  });
}

/** Marks a set done at `completedAt`, or not done when null. */
export async function setCompleted(
  db: Db,
  setId: string,
  completedAt: number | null,
): Promise<void> {
  await write(db, async (tx) => {
    const { sessionId } = await exerciseOfSet(tx, setId);
    // Ticked while editing a finished session: it happened during the session, not now.
    const session = await tx.get<{ status: string; started_at: number; ended_at: number | null }>(
      'SELECT status, started_at, ended_at FROM sessions WHERE id = ?',
      [sessionId],
    );
    const at =
      completedAt !== null && session?.status === 'completed' && session.ended_at !== null
        ? Math.max(session.started_at, Math.min(completedAt, session.ended_at))
        : completedAt;
    await tx.run('UPDATE session_sets SET completed_at = ? WHERE id = ?', [at, setId]);
    await refreshRecords(tx, sessionId);
  });
}

export async function removeSet(db: Db, setId: string): Promise<void> {
  await write(db, async (tx) => {
    const { sessionExerciseId: exerciseId, sessionId } = await exerciseOfSet(tx, setId);
    await tx.run('DELETE FROM session_sets WHERE id = ?', [setId]);
    const rest = await tx.all<{ id: string }>(
      'SELECT id FROM session_sets WHERE session_exercise_id = ? ORDER BY position',
      [exerciseId],
    );
    for (const [position, row] of rest.entries()) {
      await tx.run('UPDATE session_sets SET position = ? WHERE id = ?', [position, row.id]);
    }
    await refreshRecords(tx, sessionId);
  });
}

export async function updateCardio(
  db: Db,
  sessionId: string,
  patch: Partial<CardioDetails>,
): Promise<void> {
  checkCount('Distance', patch.distanceM, 10_000_000);
  checkCount('Steps', patch.steps, 1_000_000);
  checkCount('Resistance', patch.resistanceLevel, 100);
  const map: [keyof CardioDetails, string][] = [
    ['distanceM', 'distance_m'],
    ['steps', 'steps'],
    ['avgHrBpm', 'avg_hr_bpm'],
    ['maxHrBpm', 'max_hr_bpm'],
    ['resistanceLevel', 'resistance_level'],
    ['environment', 'environment'],
  ];
  const columns = map.filter(([key]) => patch[key] !== undefined);
  if (columns.length === 0) return;
  await write(db, async (tx) => {
    await requireEditable(tx, sessionId);
    await tx.run('INSERT OR IGNORE INTO cardio_details (session_id) VALUES (?)', [sessionId]);
    await tx.run(
      `UPDATE cardio_details SET ${columns.map(([, c]) => `${c} = ?`).join(', ')} WHERE session_id = ?`,
      [...columns.map(([key]) => (patch[key] ?? null) as SqlValue), sessionId],
    );
    await refreshRecords(tx, sessionId);
  });
}

/**
 * Notes, intensity (1–10) and an optional manual duration. While a session is in progress,
 * duration_s holds that manual duration; finishSession keeps it instead of the elapsed time.
 */
export async function updateSessionFields(
  db: Db,
  sessionId: string,
  patch: { notes?: string | null; intensity?: number | null; durationOverrideS?: number | null },
): Promise<void> {
  if (
    patch.intensity != null &&
    (!Number.isInteger(patch.intensity) || patch.intensity < 1 || patch.intensity > 10)
  ) {
    throw new RangeError('Intensity must be a whole number from 1 to 10');
  }
  checkCount('Duration', patch.durationOverrideS, 7 * 86_400);
  const columns: [string, SqlValue][] = [];
  if (patch.notes !== undefined) columns.push(['notes', patch.notes?.trim() || null]);
  if (patch.intensity !== undefined) columns.push(['intensity', patch.intensity]);
  if (patch.durationOverrideS !== undefined) columns.push(['duration_s', patch.durationOverrideS]);
  if (columns.length === 0) return;
  await write(db, async (tx) => {
    await requireEditable(tx, sessionId);
    // A finished session always has a duration: clearing it goes back to start-to-end time.
    const durationIndex = columns.findIndex(([c]) => c === 'duration_s');
    if (durationIndex >= 0 && columns[durationIndex]![1] === null) {
      const times = await tx.get<{ status: string; started_at: number; ended_at: number | null }>(
        'SELECT status, started_at, ended_at FROM sessions WHERE id = ?',
        [sessionId],
      );
      if (times?.status === 'completed' && times.ended_at !== null) {
        columns[durationIndex] = [
          'duration_s',
          Math.round((times.ended_at - times.started_at) / 1000),
        ];
      }
    }
    await tx.run(
      `UPDATE sessions SET ${columns.map(([c]) => `${c} = ?`).join(', ')}, updated_at = ? WHERE id = ?`,
      [...columns.map(([, v]) => v), Date.now(), sessionId],
    );
    await refreshRecords(tx, sessionId);
  });
}
