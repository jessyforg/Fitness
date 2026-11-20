import { notifyChange } from '@/db/changes';
import type { Db } from '@/db/driver';
import { toLocalDate } from '@/domain/dates';
import { intervalClock } from '@/domain/intervals';
import { newId } from '@/lib/ids';

import { rebuildForSession } from './recordRepository';

import type { Session, SessionStatus } from './types';

/** Thrown when starting a session while another is still in progress. */
export class ActiveSessionError extends Error {
  readonly activeSessionId: string;

  constructor(activeSessionId: string) {
    super('Another session is already in progress');
    this.name = 'ActiveSessionError';
    this.activeSessionId = activeSessionId;
  }
}

type SessionRow = {
  id: string;
  activity_type_id: string;
  status: SessionStatus;
  title: string;
  started_at: number;
  ended_at: number | null;
  local_date: string;
  duration_s: number | null;
  notes: string | null;
};

const COLUMNS =
  'id, activity_type_id, status, title, started_at, ended_at, local_date, duration_s, notes';

function toSession(row: SessionRow): Session {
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
  };
}

export async function getSession(db: Db, id: string): Promise<Session | null> {
  const row = await db.get<SessionRow>(`SELECT ${COLUMNS} FROM sessions WHERE id = ?`, [id]);
  return row ? toSession(row) : null;
}

/** The session left in progress, e.g. after the app was closed mid-workout. */
export async function getActiveSession(db: Db): Promise<Session | null> {
  const row = await db.get<SessionRow>(
    `SELECT ${COLUMNS} FROM sessions WHERE status = 'in_progress'`,
  );
  return row ? toSession(row) : null;
}

async function requireSession(db: Db, id: string): Promise<Session> {
  const session = await getSession(db, id);
  if (!session) throw new Error(`Session ${id} not found`);
  return session;
}

export async function startSession(
  db: Db,
  input: { activityTypeId: string; now: number; offsetMinutes?: number },
): Promise<Session> {
  const id = newId();
  await db.transaction(async (tx) => {
    const active = await getActiveSession(tx);
    if (active) throw new ActiveSessionError(active.id);

    const type = await tx.get<{ name: string }>(
      'SELECT name FROM activity_types WHERE id = ? AND archived_at IS NULL',
      [input.activityTypeId],
    );
    if (!type) throw new Error(`Unknown activity type ${input.activityTypeId}`);

    await tx.run(
      `INSERT INTO sessions (id, activity_type_id, status, title, started_at, local_date, created_at, updated_at)
       VALUES (?, ?, 'in_progress', ?, ?, ?, ?, ?)`,
      [
        id,
        input.activityTypeId,
        type.name,
        input.now,
        toLocalDate(input.now, input.offsetMinutes),
        input.now,
        input.now,
      ],
    );
  });
  notifyChange(['sessions']);
  return requireSession(db, id);
}

/** For interval sessions, store how many rounds were actually completed when it ended. */
async function recordRoundsCompleted(tx: Db, id: string, endedAt: number): Promise<void> {
  const row = await tx.get<{
    rounds_planned: number | null;
    work_s: number | null;
    rest_s: number | null;
    timer_started_at: number | null;
    paused_at: number | null;
    paused_ms: number;
    skipped_ms: number;
  }>(
    `SELECT rounds_planned, work_s, rest_s, timer_started_at, paused_at, paused_ms, skipped_ms
     FROM interval_details WHERE session_id = ?`,
    [id],
  );
  if (!row || row.rounds_planned === null || row.work_s === null || row.rest_s === null) return;
  const clock = intervalClock(
    { rounds: row.rounds_planned, workS: row.work_s, restS: row.rest_s },
    {
      startedAt: row.timer_started_at,
      pausedAt: row.paused_at,
      pausedMs: row.paused_ms,
      skippedMs: row.skipped_ms,
    },
    endedAt,
  );
  await tx.run('UPDATE interval_details SET rounds_completed = ? WHERE session_id = ?', [
    clock.roundsCompleted,
    id,
  ]);
}

/** Completes an in-progress session. Calling it again on a completed session is a no-op. */
export async function finishSession(db: Db, id: string, now: number): Promise<Session> {
  const changed = await db.transaction(async (tx) => {
    const session = await requireSession(tx, id);
    if (session.status === 'completed') return false;
    if (session.status === 'discarded') throw new Error('A discarded session cannot be finished');

    // If the device clock moved backwards since the start, never strand the workout:
    // end it at its start time with zero duration.
    const endedAt = Math.max(now, session.startedAt);
    // A manual duration entered during the session wins over the elapsed time.
    const durationS = session.durationS ?? Math.round((endedAt - session.startedAt) / 1000);
    await tx.run(
      `UPDATE sessions SET status = 'completed', ended_at = ?, duration_s = ?, updated_at = ?
       WHERE id = ? AND status = 'in_progress'`,
      [endedAt, durationS, now, id],
    );
    await recordRoundsCompleted(tx, id, endedAt);
    await rebuildForSession(tx, id);
    // A session started from a planned day completes that day.
    await tx.run(
      `UPDATE scheduled_activities SET status = 'completed', session_id = ?
       WHERE id = (SELECT scheduled_activity_id FROM sessions WHERE id = ?) AND status = 'planned'`,
      [id, id],
    );
    return true;
  });
  if (changed) notifyChange(['sessions', 'scheduled_activities']);
  return requireSession(db, id);
}

/** Abandons an in-progress session. It stays stored but is excluded from history and analytics. */
export async function discardSession(db: Db, id: string, now: number): Promise<void> {
  const changed = await db.transaction(async (tx) => {
    const session = await requireSession(tx, id);
    if (session.status === 'discarded') return false;
    if (session.status === 'completed') throw new Error('A completed session cannot be discarded');
    await tx.run(
      `UPDATE sessions SET status = 'discarded', ended_at = ?, updated_at = ?
       WHERE id = ? AND status = 'in_progress'`,
      [Math.max(now, session.startedAt), now, id],
    );
    return true;
  });
  if (changed) notifyChange(['sessions']);
}

/**
 * Removes a finished session from history and statistics (it is kept as discarded, never
 * hard-deleted). Its records are recomputed and a planned day it completed becomes planned again.
 */
export async function deleteSessionFromHistory(db: Db, id: string, now: number): Promise<void> {
  await db.transaction(async (tx) => {
    const session = await requireSession(tx, id);
    if (session.status !== 'completed') throw new Error('Only a finished session can be deleted');
    await tx.run("UPDATE sessions SET status = 'discarded', updated_at = ? WHERE id = ?", [
      now,
      id,
    ]);
    await tx.run(
      "UPDATE scheduled_activities SET status = 'planned', session_id = NULL WHERE session_id = ?",
      [id],
    );
    await rebuildForSession(tx, id);
  });
  notifyChange(['sessions', 'scheduled_activities']);
}
