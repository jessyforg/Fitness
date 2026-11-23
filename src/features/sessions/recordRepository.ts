import type { Db } from '@/db/driver';
import type { LoadMode } from '@/domain/loadMode';
import {
  recordsFromCardio,
  recordsFromSets,
  type RecordEvent,
  type RecordKind,
} from '@/domain/records';
import { newId } from '@/lib/ids';

export type StoredRecord = {
  kind: RecordKind;
  value: number;
  sessionId: string;
  achievedAt: number;
  /** The exercise or activity the record belongs to. */
  name: string;
  exerciseId: string | null;
  activityTypeId: string | null;
};

async function insertEvents(
  tx: Db,
  events: RecordEvent[],
  owner: { exerciseId: string | null; activityTypeId: string | null },
): Promise<void> {
  for (const e of events) {
    await tx.run(
      `INSERT INTO personal_records (id, exercise_id, activity_type_id, record_kind, value, session_id, set_id, achieved_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        newId(),
        owner.exerciseId,
        owner.activityTypeId,
        e.kind,
        e.value,
        e.sessionId,
        e.setId,
        e.at,
      ],
    );
  }
}

/**
 * Recomputes the record timeline for the given exercises and activity types from completed
 * sessions. Call inside the transaction that changed them, so records never disagree with history.
 */
export async function rebuildRecords(
  tx: Db,
  scope: { exerciseIds: string[]; activityTypeIds: string[] },
): Promise<void> {
  for (const exerciseId of new Set(scope.exerciseIds)) {
    await tx.run('DELETE FROM personal_records WHERE exercise_id = ?', [exerciseId]);
    const rows = await tx.all<{
      id: string;
      session_id: string;
      started_at: number;
      load_mode: LoadMode;
      set_kind: 'normal' | 'warmup';
      completed_at: number | null;
      round_no: number | null;
      reps: number | null;
      weight_g: number | null;
      hold_s: number | null;
    }>(
      `SELECT ss.id, se.session_id, s.started_at, ss.load_mode, ss.set_kind, ss.completed_at,
              ss.round_no, ss.reps, ss.weight_g, ss.hold_s
       FROM session_sets ss
       JOIN session_exercises se ON se.id = ss.session_exercise_id
       JOIN sessions s ON s.id = se.session_id
       WHERE se.exercise_id = ? AND s.status = 'completed'
       ORDER BY s.started_at, se.position, ss.position`,
      [exerciseId],
    );
    const events = recordsFromSets(
      rows.map((r) => ({
        setId: r.id,
        sessionId: r.session_id,
        at: r.completed_at ?? r.started_at,
        loadMode: r.load_mode,
        setKind: r.set_kind,
        completed: r.completed_at !== null,
        roundNo: r.round_no,
        reps: r.reps,
        weightG: r.weight_g,
        holdS: r.hold_s,
      })),
    );
    await insertEvents(tx, events, { exerciseId, activityTypeId: null });
  }

  for (const activityTypeId of new Set(scope.activityTypeIds)) {
    await tx.run('DELETE FROM personal_records WHERE activity_type_id = ?', [activityTypeId]);
    const mode = await tx.get<{ tracking_mode: string }>(
      `SELECT c.tracking_mode FROM activity_types t JOIN activity_categories c ON c.id = t.category_id
       WHERE t.id = ?`,
      [activityTypeId],
    );
    if (mode?.tracking_mode !== 'cardio') continue;
    const rows = await tx.all<{
      id: string;
      started_at: number;
      duration_s: number | null;
      distance_m: number | null;
    }>(
      `SELECT s.id, s.started_at, s.duration_s, c.distance_m
       FROM sessions s LEFT JOIN cardio_details c ON c.session_id = s.id
       WHERE s.activity_type_id = ? AND s.status = 'completed'
       ORDER BY s.started_at`,
      [activityTypeId],
    );
    const events = recordsFromCardio(
      rows.map((r) => ({
        sessionId: r.id,
        at: r.started_at,
        distanceM: r.distance_m,
        durationS: r.duration_s,
      })),
    );
    await insertEvents(tx, events, { exerciseId: null, activityTypeId });
  }
}

/** Rebuilds everything a session touches (its exercises, `extraExerciseIds`, its activity). */
export async function rebuildForSession(
  tx: Db,
  sessionId: string,
  extraExerciseIds: string[] = [],
): Promise<void> {
  const session = await tx.get<{ activity_type_id: string }>(
    'SELECT activity_type_id FROM sessions WHERE id = ?',
    [sessionId],
  );
  if (!session) return;
  const exercises = await tx.all<{ exercise_id: string }>(
    'SELECT DISTINCT exercise_id FROM session_exercises WHERE session_id = ?',
    [sessionId],
  );
  await rebuildRecords(tx, {
    exerciseIds: [...exercises.map((e) => e.exercise_id), ...extraExerciseIds],
    activityTypeIds: [session.activity_type_id],
  });
}

const SELECT = `SELECT r.record_kind, r.value, r.session_id, r.achieved_at, r.exercise_id,
  r.activity_type_id, COALESCE(e.name, t.name) AS name
  FROM personal_records r
  LEFT JOIN exercises e ON e.id = r.exercise_id
  LEFT JOIN activity_types t ON t.id = r.activity_type_id`;

type Row = {
  record_kind: RecordKind;
  value: number;
  session_id: string;
  achieved_at: number;
  exercise_id: string | null;
  activity_type_id: string | null;
  name: string;
};

const toRecord = (r: Row): StoredRecord => ({
  kind: r.record_kind,
  value: r.value,
  sessionId: r.session_id,
  achievedAt: r.achieved_at,
  name: r.name,
  exerciseId: r.exercise_id,
  activityTypeId: r.activity_type_id,
});

/** Records set in this session (each was a new best when it happened). */
export async function recordsForSession(db: Db, sessionId: string): Promise<StoredRecord[]> {
  const rows = await db.all<Row>(`${SELECT} WHERE r.session_id = ? ORDER BY name, r.record_kind`, [
    sessionId,
  ]);
  return rows.map(toRecord);
}

/** The current best of each kind for an exercise. */
export async function currentRecords(db: Db, exerciseId: string): Promise<StoredRecord[]> {
  const rows = await db.all<Row>(
    `${SELECT} WHERE r.exercise_id = ? AND r.achieved_at = (
       SELECT MAX(r2.achieved_at) FROM personal_records r2
       WHERE r2.exercise_id = r.exercise_id AND r2.record_kind = r.record_kind)
     ORDER BY r.record_kind`,
    [exerciseId],
  );
  // Several rows can share the latest timestamp; keep the best value per kind.
  const best = new Map<RecordKind, StoredRecord>();
  for (const record of rows.map(toRecord)) {
    const current = best.get(record.kind);
    if (!current || record.value > current.value) best.set(record.kind, record);
  }
  return [...best.values()];
}

/** Records set from `since` (epoch ms) on, newest first. */
export async function recentRecords(db: Db, since: number, limit: number): Promise<StoredRecord[]> {
  const rows = await db.all<Row>(
    `${SELECT} WHERE r.achieved_at >= ? ORDER BY r.achieved_at DESC, name LIMIT ?`,
    [since, limit],
  );
  return rows.map(toRecord);
}

/** Records set in finished sessions dated from `start` (inclusive) to `end` (exclusive). */
export async function recordsBetween(db: Db, start: string, end: string): Promise<StoredRecord[]> {
  const rows = await db.all<Row>(
    `${SELECT} JOIN sessions s ON s.id = r.session_id
     WHERE s.status = 'completed' AND s.local_date >= ? AND s.local_date < ?
     ORDER BY r.achieved_at DESC, name`,
    [start, end],
  );
  return rows.map(toRecord);
}
