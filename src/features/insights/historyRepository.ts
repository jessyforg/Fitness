import type { Db, SqlValue } from '@/db/driver';
import type { TrackingMode } from '@/domain/catalog';
import { monthRange } from '@/domain/dates';
import type { LoadMode } from '@/domain/loadMode';
import { bestSet } from '@/domain/records';
import { likePattern } from '@/lib/likePattern';

export type HistoryEntry = {
  id: string;
  title: string;
  localDate: string;
  startedAt: number;
  durationS: number | null;
  activityName: string;
  categoryId: string;
  categoryKey: string;
  trackingMode: TrackingMode;
  /** Completed working sets (no warm-ups, no interval round ticks). */
  completedSets: number;
  /** Lifted volume in grams (external load only), as in the session summary. */
  volumeG: number;
  distanceM: number | null;
  recordCount: number;
};

/** Position after the last entry shown, for "load more". */
export type HistoryCursor = { startedAt: number; id: string };

export type HistoryFilters = {
  query?: string;
  categoryId?: string | null;
  /** Only this day (YYYY-MM-DD). */
  localDate?: string;
  limit: number;
  before?: HistoryCursor;
};

const ENTRY_SELECT = `SELECT s.id, s.title, s.local_date, s.started_at, s.duration_s,
    t.name AS activity_name, c.id AS category_id, c.key AS category_key, c.tracking_mode,
    (SELECT COUNT(*) FROM session_sets ss JOIN session_exercises se ON se.id = ss.session_exercise_id
       WHERE se.session_id = s.id AND ss.completed_at IS NOT NULL AND ss.set_kind = 'normal'
       AND ss.round_no IS NULL) AS completed_sets,
    (SELECT COALESCE(SUM(ss.reps * ss.weight_g), 0) FROM session_sets ss
       JOIN session_exercises se ON se.id = ss.session_exercise_id
       WHERE se.session_id = s.id AND ss.completed_at IS NOT NULL AND ss.set_kind = 'normal'
       AND ss.load_mode = 'external' AND ss.reps IS NOT NULL AND ss.weight_g IS NOT NULL) AS volume_g,
    cd.distance_m,
    (SELECT COUNT(*) FROM personal_records r WHERE r.session_id = s.id) AS record_count
  FROM sessions s
  JOIN activity_types t ON t.id = s.activity_type_id
  JOIN activity_categories c ON c.id = t.category_id
  LEFT JOIN cardio_details cd ON cd.session_id = s.id`;

type EntryRow = {
  id: string;
  title: string;
  local_date: string;
  started_at: number;
  duration_s: number | null;
  activity_name: string;
  category_id: string;
  category_key: string;
  tracking_mode: TrackingMode;
  completed_sets: number;
  volume_g: number;
  distance_m: number | null;
  record_count: number;
};

const toEntry = (r: EntryRow): HistoryEntry => ({
  id: r.id,
  title: r.title,
  localDate: r.local_date,
  startedAt: r.started_at,
  durationS: r.duration_s,
  activityName: r.activity_name,
  categoryId: r.category_id,
  categoryKey: r.category_key,
  trackingMode: r.tracking_mode,
  completedSets: r.completed_sets,
  volumeG: r.volume_g,
  distanceM: r.distance_m,
  recordCount: r.record_count,
});

/** Finished sessions, newest first. Search matches the title and notes. */
export async function listHistory(db: Db, filters: HistoryFilters): Promise<HistoryEntry[]> {
  const where = ["s.status = 'completed'"];
  const params: SqlValue[] = [];
  const query = filters.query?.trim();
  if (query) {
    where.push("(s.title LIKE ? ESCAPE '\\' OR s.notes LIKE ? ESCAPE '\\')");
    params.push(likePattern(query), likePattern(query));
  }
  if (filters.categoryId) {
    where.push('c.id = ?');
    params.push(filters.categoryId);
  }
  if (filters.localDate) {
    where.push('s.local_date = ?');
    params.push(filters.localDate);
  }
  if (filters.before) {
    where.push('(s.started_at < ? OR (s.started_at = ? AND s.id < ?))');
    params.push(filters.before.startedAt, filters.before.startedAt, filters.before.id);
  }
  const rows = await db.all<EntryRow>(
    `${ENTRY_SELECT} WHERE ${where.join(' AND ')} ORDER BY s.started_at DESC, s.id DESC LIMIT ?`,
    [...params, filters.limit],
  );
  return rows.map(toEntry);
}

export type HistoryDay = {
  localDate: string;
  sessions: { id: string; title: string; categoryKey: string }[];
};

/** Days of a month (1–12) that have finished sessions, in date order. */
export async function historyMonth(db: Db, year: number, month: number): Promise<HistoryDay[]> {
  const { start, end } = monthRange(year, month);
  const rows = await db.all<{ id: string; title: string; local_date: string; key: string }>(
    `SELECT s.id, s.title, s.local_date, c.key
     FROM sessions s
     JOIN activity_types t ON t.id = s.activity_type_id
     JOIN activity_categories c ON c.id = t.category_id
     WHERE s.status = 'completed' AND s.local_date >= ? AND s.local_date < ?
     ORDER BY s.local_date, s.started_at`,
    [start, end],
  );
  const days: HistoryDay[] = [];
  for (const r of rows) {
    let day = days[days.length - 1];
    if (day?.localDate !== r.local_date) {
      day = { localDate: r.local_date, sessions: [] };
      days.push(day);
    }
    day.sessions.push({ id: r.id, title: r.title, categoryKey: r.key });
  }
  return days;
}

export type ExerciseHistoryEntry = {
  sessionId: string;
  localDate: string;
  title: string;
  completedSets: number;
  best: {
    loadMode: LoadMode;
    reps: number | null;
    weightG: number | null;
    holdS: number | null;
  } | null;
};

/** The most recent finished sessions that included an exercise, with the best set of each. */
export async function exerciseHistory(
  db: Db,
  exerciseId: string,
  limit: number,
): Promise<ExerciseHistoryEntry[]> {
  const sessions = await db.all<{ id: string; local_date: string; title: string }>(
    `SELECT s.id, s.local_date, s.title FROM sessions s
     WHERE s.status = 'completed'
       AND EXISTS (SELECT 1 FROM session_exercises se WHERE se.session_id = s.id AND se.exercise_id = ?)
     ORDER BY s.started_at DESC, s.id DESC LIMIT ?`,
    [exerciseId, limit],
  );
  if (sessions.length === 0) return [];
  const sets = await db.all<{
    session_id: string;
    load_mode: LoadMode;
    set_kind: 'normal' | 'warmup';
    completed_at: number | null;
    round_no: number | null;
    reps: number | null;
    weight_g: number | null;
    hold_s: number | null;
  }>(
    `SELECT se.session_id, ss.load_mode, ss.set_kind, ss.completed_at, ss.round_no, ss.reps,
            ss.weight_g, ss.hold_s
     FROM session_sets ss JOIN session_exercises se ON se.id = ss.session_exercise_id
     WHERE se.exercise_id = ? AND se.session_id IN (${sessions.map(() => '?').join(', ')})
     ORDER BY se.position, ss.position`,
    [exerciseId, ...sessions.map((s) => s.id)],
  );
  return sessions.map((s) => {
    const mine = sets
      .filter((x) => x.session_id === s.id)
      .map((x) => ({
        loadMode: x.load_mode,
        setKind: x.set_kind,
        completed: x.completed_at !== null,
        roundNo: x.round_no,
        reps: x.reps,
        weightG: x.weight_g,
        holdS: x.hold_s,
      }));
    const best = bestSet(mine);
    return {
      sessionId: s.id,
      localDate: s.local_date,
      title: s.title,
      completedSets: mine.filter((x) => x.completed && x.setKind === 'normal' && x.roundNo === null)
        .length,
      best: best
        ? { loadMode: best.loadMode, reps: best.reps, weightG: best.weightG, holdS: best.holdS }
        : null,
    };
  });
}

/** Categories that have at least one finished session, for the history filter. */
export async function historyCategories(db: Db): Promise<{ id: string; name: string }[]> {
  return db.all<{ id: string; name: string }>(
    `SELECT c.id, c.name FROM activity_categories c
     WHERE EXISTS (SELECT 1 FROM sessions s JOIN activity_types t ON t.id = s.activity_type_id
                   WHERE t.category_id = c.id AND s.status = 'completed')
     ORDER BY c.sort_order`,
  );
}
