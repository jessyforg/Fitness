import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { subscribeChanges } from '@/db/changes';
import { createTestDb } from '@/db/testing/createTestDb';

import {
  ActiveSessionError,
  discardSession,
  finishSession,
  getActiveSession,
  getSession,
  startSession,
} from './sessionRepository';

const RUNNING = 'builtin:activity:running';
const WEIGHTS = 'builtin:activity:weight-training';
const START = Date.UTC(2026, 10, 17, 22, 30); // 22:30 UTC
const UTC_PLUS_8 = -480;

describe('startSession', () => {
  test('creates an in-progress session titled after the activity, dated locally', async () => {
    const db = await createTestDb();
    const session = await startSession(db, {
      activityTypeId: RUNNING,
      now: START,
      offsetMinutes: UTC_PLUS_8,
    });
    expect(session).toMatchObject({
      activityTypeId: RUNNING,
      status: 'in_progress',
      title: 'Running',
      startedAt: START,
      endedAt: null,
      durationS: null,
      localDate: '2026-11-18', // 06:30 next morning in UTC+8
    });
    expect(await getActiveSession(db)).toEqual(session);
  });

  test('refuses a second session while one is active and names the active one', async () => {
    const db = await createTestDb();
    const first = await startSession(db, { activityTypeId: RUNNING, now: START });
    const attempt = startSession(db, { activityTypeId: WEIGHTS, now: START + 1000 });
    await expect(attempt).rejects.toBeInstanceOf(ActiveSessionError);
    await expect(attempt).rejects.toMatchObject({ activeSessionId: first.id });
    expect(await db.get('SELECT COUNT(*) AS n FROM sessions')).toEqual({ n: 1 });
  });

  test('rejects an unknown or archived activity type', async () => {
    const db = await createTestDb();
    await expect(startSession(db, { activityTypeId: 'nope', now: START })).rejects.toThrow(
      /activity/i,
    );
    await db.run('UPDATE activity_types SET archived_at = 1 WHERE id = ?', [RUNNING]);
    await expect(startSession(db, { activityTypeId: RUNNING, now: START })).rejects.toThrow(
      /activity/i,
    );
  });

  test('announces the change', async () => {
    const db = await createTestDb();
    const changes: string[][] = [];
    const unsubscribe = subscribeChanges((t) => changes.push(t));
    await startSession(db, { activityTypeId: RUNNING, now: START });
    unsubscribe();
    expect(changes).toEqual([['sessions']]);
  });
});

describe('finishSession', () => {
  test('completes the session with end time and whole-second duration', async () => {
    const db = await createTestDb();
    const { id } = await startSession(db, { activityTypeId: RUNNING, now: START });
    const done = await finishSession(db, id, START + 30 * 60_000 + 400);
    expect(done).toMatchObject({
      status: 'completed',
      endedAt: START + 30 * 60_000 + 400,
      durationS: 1800,
    });
    expect(await getActiveSession(db)).toBeNull();
  });

  test('finishing twice changes nothing the second time', async () => {
    const db = await createTestDb();
    const { id } = await startSession(db, { activityTypeId: RUNNING, now: START });
    const first = await finishSession(db, id, START + 60_000);
    const second = await finishSession(db, id, START + 120_000);
    expect(second).toEqual(first);
    expect(await db.get("SELECT COUNT(*) AS n FROM sessions WHERE status = 'completed'")).toEqual({
      n: 1,
    });
  });

  test('cannot finish a discarded session', async () => {
    const db = await createTestDb();
    const { id } = await startSession(db, { activityTypeId: RUNNING, now: START });
    await discardSession(db, id, START + 1000);
    await expect(finishSession(db, id, START + 2000)).rejects.toThrow(/discarded/i);
  });

  test('a clock that moved backwards still finishes the workout, with zero duration', async () => {
    const db = await createTestDb();
    const { id } = await startSession(db, { activityTypeId: RUNNING, now: START });
    const done = await finishSession(db, id, START - 60_000);
    expect(done).toMatchObject({ status: 'completed', endedAt: START, durationS: 0 });
  });

  test('finishing a session that is discarded at the same moment reports the conflict', async () => {
    const db = await createTestDb();
    const { id } = await startSession(db, { activityTypeId: RUNNING, now: START });
    const [discarded, finished] = await Promise.allSettled([
      discardSession(db, id, START + 1000),
      finishSession(db, id, START + 1000),
    ]);
    expect(discarded.status).toBe('fulfilled');
    expect(finished.status).toBe('rejected');
    expect((await getSession(db, id))?.status).toBe('discarded');
  });

  test('throws for an unknown session', async () => {
    const db = await createTestDb();
    await expect(finishSession(db, 'missing', START)).rejects.toThrow(/not found/i);
  });
});

describe('discardSession', () => {
  test('discards the active session so a new one can start', async () => {
    const db = await createTestDb();
    const { id } = await startSession(db, { activityTypeId: RUNNING, now: START });
    await discardSession(db, id, START + 1000);
    expect((await getSession(db, id))?.status).toBe('discarded');
    expect(await getActiveSession(db)).toBeNull();
    await expect(
      startSession(db, { activityTypeId: WEIGHTS, now: START + 2000 }),
    ).resolves.toMatchObject({ status: 'in_progress' });
  });

  test('cannot discard a completed session', async () => {
    const db = await createTestDb();
    const { id } = await startSession(db, { activityTypeId: RUNNING, now: START });
    await finishSession(db, id, START + 1000);
    await expect(discardSession(db, id, START + 2000)).rejects.toThrow(/completed/i);
    expect((await getSession(db, id))?.status).toBe('completed');
  });
});

describe('persistence', () => {
  test('an in-progress session survives closing and reopening the database file', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'fittrack-'));
    const file = path.join(dir, 'test.db');
    try {
      const db = await createTestDb(file);
      const started = await startSession(db, { activityTypeId: RUNNING, now: START });
      db.close(); // simulates the app being killed

      const reopened = await createTestDb(file); // migrations are a no-op the second time
      expect(await getActiveSession(reopened)).toEqual(started);
      reopened.close();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
