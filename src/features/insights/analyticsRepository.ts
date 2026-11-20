import type { Db } from '@/db/driver';
import type { SessionFact } from '@/domain/analytics';
import type { LoadMode } from '@/domain/loadMode';
import { estimatedOneRepMax, heaviestLift } from '@/domain/records';

/** Every finished session (optionally from a date on), oldest first. */
export async function sessionFacts(db: Db, from?: string): Promise<SessionFact[]> {
  const rows = await db.all<{
    local_date: string;
    duration_s: number | null;
    activity_type_id: string;
    category_id: string;
    category_name: string;
    distance_m: number | null;
  }>(
    `SELECT s.local_date, s.duration_s, s.activity_type_id, c.id AS category_id,
            c.name AS category_name, cd.distance_m
     FROM sessions s
     JOIN activity_types t ON t.id = s.activity_type_id
     JOIN activity_categories c ON c.id = t.category_id
     LEFT JOIN cardio_details cd ON cd.session_id = s.id
     WHERE s.status = 'completed' AND s.local_date >= ?
     ORDER BY s.local_date, s.started_at`,
    [from ?? '0000-01-01'],
  );
  return rows.map((r) => ({
    localDate: r.local_date,
    durationS: r.duration_s,
    activityTypeId: r.activity_type_id,
    categoryId: r.category_id,
    categoryName: r.category_name,
    distanceM: r.distance_m,
  }));
}

type SetRow = {
  session_id: string;
  local_date: string;
  load_mode: LoadMode;
  set_kind: 'normal' | 'warmup';
  completed_at: number | null;
  round_no: number | null;
  reps: number | null;
  weight_g: number | null;
  hold_s: number | null;
};

const toShape = (r: SetRow) => ({
  loadMode: r.load_mode,
  setKind: r.set_kind,
  completed: r.completed_at !== null,
  roundNo: r.round_no,
  reps: r.reps,
  weightG: r.weight_g,
  holdS: r.hold_s,
});

async function exerciseSets(db: Db, exerciseId: string, from: string): Promise<SetRow[]> {
  return db.all<SetRow>(
    `SELECT se.session_id, s.local_date, ss.load_mode, ss.set_kind, ss.completed_at, ss.round_no,
            ss.reps, ss.weight_g, ss.hold_s
     FROM session_sets ss
     JOIN session_exercises se ON se.id = ss.session_exercise_id
     JOIN sessions s ON s.id = se.session_id
     WHERE se.exercise_id = ? AND s.status = 'completed' AND s.local_date >= ?
     ORDER BY s.started_at, se.position, ss.position`,
    [exerciseId, from],
  );
}

export type StrengthPoint = {
  sessionId: string;
  localDate: string;
  heaviestG: number;
  /** Best estimated one-rep max of the session's sets (1–10 reps), if any. */
  estimatedMaxG: number | null;
};

/** One point per finished session that lifted weight on this exercise, oldest first. */
export async function strengthSeries(db: Db, exerciseId: string): Promise<StrengthPoint[]> {
  const rows = await exerciseSets(db, exerciseId, '0000-01-01');
  const bySession = new Map<string, SetRow[]>();
  for (const r of rows) bySession.set(r.session_id, [...(bySession.get(r.session_id) ?? []), r]);
  const points: StrengthPoint[] = [];
  for (const [sessionId, sets] of bySession) {
    const shapes = sets.map(toShape);
    const heaviestG = heaviestLift(shapes);
    if (heaviestG === null) continue;
    const estimates = shapes
      .filter((s) => heaviestLift([s]) !== null)
      .map((s) => estimatedOneRepMax(s.weightG!, s.reps!))
      .filter((v): v is number => v !== null);
    points.push({
      sessionId,
      localDate: sets[0]!.local_date,
      heaviestG,
      estimatedMaxG: estimates.length ? Math.max(...estimates) : null,
    });
  }
  return points;
}

/** Heaviest counted lift of an exercise since a date, for lifting goals. */
export async function heaviestLiftSince(
  db: Db,
  exerciseId: string,
  from: string,
): Promise<number | null> {
  return heaviestLift((await exerciseSets(db, exerciseId, from)).map(toShape));
}

export type CardioPoint = {
  sessionId: string;
  localDate: string;
  distanceM: number | null;
  durationS: number | null;
};

/** Finished sessions of one activity type, oldest first. */
export async function cardioSeries(db: Db, activityTypeId: string): Promise<CardioPoint[]> {
  const rows = await db.all<{
    id: string;
    local_date: string;
    distance_m: number | null;
    duration_s: number | null;
  }>(
    `SELECT s.id, s.local_date, cd.distance_m, s.duration_s
     FROM sessions s LEFT JOIN cardio_details cd ON cd.session_id = s.id
     WHERE s.activity_type_id = ? AND s.status = 'completed'
     ORDER BY s.started_at`,
    [activityTypeId],
  );
  return rows.map((r) => ({
    sessionId: r.id,
    localDate: r.local_date,
    distanceM: r.distance_m,
    durationS: r.duration_s,
  }));
}

/** Exercises with at least one completed set in a finished session, most recently used first. */
export async function loggedExercises(db: Db): Promise<{ id: string; name: string }[]> {
  return db.all<{ id: string; name: string }>(
    `SELECT e.id, e.name FROM exercises e
     JOIN session_exercises se ON se.exercise_id = e.id
     JOIN sessions s ON s.id = se.session_id
     WHERE s.status = 'completed' AND e.measure = 'reps_weight'
       AND EXISTS (SELECT 1 FROM session_sets ss WHERE ss.session_exercise_id = se.id
                   AND ss.completed_at IS NOT NULL AND ss.load_mode = 'external'
                   AND ss.weight_g > 0 AND ss.reps > 0)
     GROUP BY e.id ORDER BY MAX(s.started_at) DESC`,
  );
}

/** Cardio activity types with at least one finished session, most recent first. */
export async function cardioActivities(db: Db): Promise<{ id: string; name: string }[]> {
  return db.all<{ id: string; name: string }>(
    `SELECT t.id, t.name FROM activity_types t
     JOIN activity_categories c ON c.id = t.category_id
     JOIN sessions s ON s.activity_type_id = t.id
     WHERE c.tracking_mode = 'cardio' AND s.status = 'completed'
     GROUP BY t.id ORDER BY MAX(s.started_at) DESC`,
  );
}

/** Scheduled activities from a date on, for the completion rate. */
export async function scheduledSince(
  db: Db,
  from: string,
): Promise<{ localDate: string; status: 'planned' | 'completed' | 'skipped' }[]> {
  const rows = await db.all<{ local_date: string; status: 'planned' | 'completed' | 'skipped' }>(
    'SELECT local_date, status FROM scheduled_activities WHERE local_date >= ? ORDER BY local_date',
    [from],
  );
  return rows.map((r) => ({ localDate: r.local_date, status: r.status }));
}
