import { notifyChange } from '@/db/changes';
import type { Db } from '@/db/driver';
import { intervalClock, type IntervalConfig } from '@/domain/intervals';
import { newId } from '@/lib/ids';

import { requireEditable, requireInProgress, sessionOfExercise } from './sessionDetailRepository';
import type { MetricDefinition } from './types';

type IntervalRow = {
  rounds_planned: number | null;
  work_s: number | null;
  rest_s: number | null;
  timer_started_at: number | null;
  paused_at: number | null;
  paused_ms: number;
  skipped_ms: number;
};

async function write<T>(db: Db, fn: (tx: Db) => Promise<T>): Promise<T> {
  const result = await db.transaction(fn);
  notifyChange(['sessions']);
  return result;
}

async function requireConfigured(tx: Db, sessionId: string): Promise<IntervalRow> {
  await requireInProgress(tx, sessionId);
  const row = await tx.get<IntervalRow>(
    `SELECT rounds_planned, work_s, rest_s, timer_started_at, paused_at, paused_ms, skipped_ms
     FROM interval_details WHERE session_id = ?`,
    [sessionId],
  );
  if (!row || row.rounds_planned === null || row.work_s === null || row.rest_s === null) {
    throw new Error('Set rounds, work and rest first');
  }
  return row;
}

/** Rounds (1–100), work (5 s–1 h) and rest (0–1 h). Only before the timer starts. */
export async function configureIntervals(
  db: Db,
  sessionId: string,
  config: IntervalConfig,
): Promise<void> {
  const { rounds, workS, restS } = config;
  if (!Number.isInteger(rounds) || rounds < 1 || rounds > 100) {
    throw new RangeError('Rounds must be 1–100');
  }
  if (!Number.isInteger(workS) || workS < 5 || workS > 3600) {
    throw new RangeError('Work must be 5 s to 1 hour');
  }
  if (!Number.isInteger(restS) || restS < 0 || restS > 3600) {
    throw new RangeError('Rest must be 0 s to 1 hour');
  }
  await write(db, async (tx) => {
    await requireInProgress(tx, sessionId);
    const existing = await tx.get<{ timer_started_at: number | null }>(
      'SELECT timer_started_at FROM interval_details WHERE session_id = ?',
      [sessionId],
    );
    if (existing?.timer_started_at != null) {
      throw new Error('The timer has already started');
    }
    await tx.run('INSERT OR IGNORE INTO interval_details (session_id) VALUES (?)', [sessionId]);
    await tx.run(
      'UPDATE interval_details SET rounds_planned = ?, work_s = ?, rest_s = ? WHERE session_id = ?',
      [rounds, workS, restS, sessionId],
    );
  });
}

export async function startIntervalTimer(db: Db, sessionId: string, now: number): Promise<void> {
  await write(db, async (tx) => {
    await requireConfigured(tx, sessionId);
    await tx.run(
      'UPDATE interval_details SET timer_started_at = ? WHERE session_id = ? AND timer_started_at IS NULL',
      [now, sessionId],
    );
  });
}

export async function pauseIntervalTimer(db: Db, sessionId: string, now: number): Promise<void> {
  await write(db, async (tx) => {
    const row = await requireConfigured(tx, sessionId);
    if (row.timer_started_at === null || row.paused_at !== null) return;
    await tx.run('UPDATE interval_details SET paused_at = ? WHERE session_id = ?', [
      now,
      sessionId,
    ]);
  });
}

export async function resumeIntervalTimer(db: Db, sessionId: string, now: number): Promise<void> {
  await write(db, async (tx) => {
    const row = await requireConfigured(tx, sessionId);
    if (row.paused_at === null) return;
    await tx.run(
      'UPDATE interval_details SET paused_ms = ?, paused_at = NULL WHERE session_id = ?',
      [row.paused_ms + Math.max(0, now - row.paused_at), sessionId],
    );
  });
}

/**
 * Jumps to the start of the next phase (work → rest, rest → next round). When the screen
 * passes the phase it showed (e.g. "work-3"), a second tap after that phase ended does nothing.
 */
export async function skipIntervalPhase(
  db: Db,
  sessionId: string,
  now: number,
  expectedPhaseKey?: string,
): Promise<void> {
  await write(db, async (tx) => {
    const row = await requireConfigured(tx, sessionId);
    const clock = intervalClock(
      { rounds: row.rounds_planned!, workS: row.work_s!, restS: row.rest_s! },
      {
        startedAt: row.timer_started_at,
        pausedAt: row.paused_at,
        pausedMs: row.paused_ms,
        skippedMs: row.skipped_ms,
      },
      now,
    );
    if (clock.phase !== 'work' && clock.phase !== 'rest') return;
    if (expectedPhaseKey && expectedPhaseKey !== `${clock.phase}-${clock.round}`) return;
    await tx.run('UPDATE interval_details SET skipped_ms = ? WHERE session_id = ?', [
      row.skipped_ms + Math.ceil(clock.phaseRemainingMs),
      sessionId,
    ]);
  });
}

/**
 * Marks an exercise done (or not) in a round. Setting rather than toggling means a repeated
 * tap, or a tap that lands as the round changes, can never undo a different round.
 */
export async function setRoundExercise(
  db: Db,
  sessionExerciseId: string,
  roundNo: number,
  done: boolean,
  now: number,
): Promise<void> {
  await write(db, async (tx) => {
    await sessionOfExercise(tx, sessionExerciseId);
    const existing = await tx.get<{ id: string }>(
      'SELECT id FROM session_sets WHERE session_exercise_id = ? AND round_no = ?',
      [sessionExerciseId, roundNo],
    );
    if (!done) {
      if (existing) await tx.run('DELETE FROM session_sets WHERE id = ?', [existing.id]);
      return;
    }
    if (existing) return;
    const { n } = (await tx.get<{ n: number }>(
      'SELECT COUNT(*) AS n FROM session_sets WHERE session_exercise_id = ?',
      [sessionExerciseId],
    ))!;
    const { load_mode } = (await tx.get<{ load_mode: string }>(
      `SELECT e.load_mode FROM session_exercises se JOIN exercises e ON e.id = se.exercise_id
       WHERE se.id = ?`,
      [sessionExerciseId],
    ))!;
    await tx.run(
      `INSERT INTO session_sets (id, session_exercise_id, position, round_no, set_kind, load_mode, completed_at)
       VALUES (?, ?, ?, ?, 'normal', ?, ?)`,
      [newId(), sessionExerciseId, n, roundNo, load_mode, now],
    );
  });
}

export async function listMetricDefinitions(db: Db): Promise<MetricDefinition[]> {
  const rows = await db.all<{ id: string; key: string; name: string; unit: string | null }>(
    'SELECT id, key, name, unit FROM metric_definitions WHERE archived_at IS NULL ORDER BY name',
  );
  return rows;
}

/** Sets a metric for a session (0 is a real value), or removes it when `value` is null. */
export async function setSessionMetric(
  db: Db,
  sessionId: string,
  metricId: string,
  value: number | null,
): Promise<void> {
  if (value !== null && (!Number.isInteger(value) || value < 0 || value > 1_000_000)) {
    throw new RangeError('Enter a whole number from 0 to 1,000,000');
  }
  await write(db, async (tx) => {
    await requireEditable(tx, sessionId);
    if (value === null) {
      await tx.run('DELETE FROM session_metrics WHERE session_id = ? AND metric_id = ?', [
        sessionId,
        metricId,
      ]);
      return;
    }
    await tx.run(
      `INSERT INTO session_metrics (session_id, metric_id, value) VALUES (?, ?, ?)
       ON CONFLICT(session_id, metric_id) DO UPDATE SET value = excluded.value`,
      [sessionId, metricId, value],
    );
  });
}
