import { createTestDb } from '@/db/testing/createTestDb';
import {
  addSessionExercise,
  addSet,
  getSessionDetail,
  setCompleted,
  updateCardio,
  updateSessionFields,
  updateSet,
} from '@/features/sessions/sessionDetailRepository';
import {
  deleteSessionFromHistory,
  discardSession,
  finishSession,
  startSession,
} from '@/features/sessions/sessionRepository';

import { exerciseHistory, historyCategories, historyMonth, listHistory } from './historyRepository';

const WEIGHTS = 'builtin:activity:weight-training';
const RUNNING = 'builtin:activity:running';
const YOGA = 'builtin:activity:yoga';
const BENCH = 'builtin:exercise:barbell-bench-press';

type Db = Awaited<ReturnType<typeof createTestDb>>;

const at = (date: string, hour = 8) =>
  Date.parse(`${date}T${String(hour).padStart(2, '0')}:00:00Z`);

async function session(db: Db, activityTypeId: string, date: string, notes?: string, hour = 8) {
  const s = await startSession(db, { activityTypeId, now: at(date, hour), offsetMinutes: 0 });
  if (notes) await updateSessionFields(db, s.id, { notes });
  await finishSession(db, s.id, at(date, hour) + 1_800_000);
  return s.id;
}

/** Bench session with the given sets: [kg, reps, kind?] (all completed). */
async function bench(db: Db, date: string, sets: [number, number, ('normal' | 'warmup')?][]) {
  const s = await startSession(db, { activityTypeId: WEIGHTS, now: at(date), offsetMinutes: 0 });
  const exId = await addSessionExercise(db, s.id, BENCH);
  for (let i = 1; i < sets.length; i++) await addSet(db, exId);
  const detail = (await getSessionDetail(db, s.id))!.exercises[0]!.sets;
  for (const [i, [kg, reps, kind]] of sets.entries()) {
    await updateSet(db, detail[i]!.id, { weightG: kg * 1000, reps, setKind: kind ?? 'normal' });
    await setCompleted(db, detail[i]!.id, at(date) + 60_000 * (i + 1));
  }
  await finishSession(db, s.id, at(date) + 3_600_000);
  return s.id;
}

describe('listHistory', () => {
  test('finished sessions only, newest first, with a per-session summary', async () => {
    const db = await createTestDb();
    const benchId = await bench(db, '2026-11-02', [
      [40, 10, 'warmup'],
      [60, 5],
      [60, 5],
    ]);
    const runId = await session(db, RUNNING, '2026-11-03');
    await updateCardio(db, runId, { distanceM: 5000 });
    const open = await startSession(db, { activityTypeId: YOGA, now: at('2026-11-04') });
    await discardSession(db, open.id, at('2026-11-04') + 1);

    const entries = await listHistory(db, { limit: 10 });
    expect(entries.map((e) => e.id)).toEqual([runId, benchId]);
    expect(entries[1]).toMatchObject({
      completedSets: 2,
      volumeG: 600_000,
      recordCount: 3,
      categoryKey: 'strength',
      trackingMode: 'strength',
      localDate: '2026-11-02',
    });
    expect(entries[0]).toMatchObject({ distanceM: 5000, trackingMode: 'cardio', durationS: 1800 });
  });

  test('search matches title or notes, literally', async () => {
    const db = await createTestDb();
    const a = await session(db, RUNNING, '2026-11-01', 'Hill repeats 100%');
    const b = await session(db, YOGA, '2026-11-02');
    expect((await listHistory(db, { limit: 10, query: 'hill' })).map((e) => e.id)).toEqual([a]);
    expect((await listHistory(db, { limit: 10, query: 'yoga' })).map((e) => e.id)).toEqual([b]);
    expect((await listHistory(db, { limit: 10, query: '100%' })).map((e) => e.id)).toEqual([a]);
    expect(await listHistory(db, { limit: 10, query: '_' })).toEqual([]);
  });

  test('category filter and paging with a cursor', async () => {
    const db = await createTestDb();
    const ids: string[] = [];
    for (let d = 1; d <= 5; d++) ids.push(await session(db, RUNNING, `2026-11-0${d}`));
    await session(db, YOGA, '2026-11-06');
    const running = 'builtin:category:running-walking';
    const page1 = await listHistory(db, { limit: 2, categoryId: running });
    expect(page1.map((e) => e.id)).toEqual([ids[4], ids[3]]);
    const last = page1[1]!;
    const page2 = await listHistory(db, {
      limit: 10,
      categoryId: running,
      before: { startedAt: last.startedAt, id: last.id },
    });
    expect(page2.map((e) => e.id)).toEqual([ids[2], ids[1], ids[0]]);
  });

  test('a session deleted from history disappears', async () => {
    const db = await createTestDb();
    const id = await session(db, YOGA, '2026-11-01');
    await deleteSessionFromHistory(db, id, at('2026-11-02'));
    expect(await listHistory(db, { limit: 10 })).toEqual([]);
  });
});

describe('historyMonth', () => {
  test('groups a month by day and stops at the month boundary', async () => {
    const db = await createTestDb();
    await session(db, RUNNING, '2026-11-30');
    const dec1 = await session(db, YOGA, '2026-12-01');
    const dec1b = await session(db, RUNNING, '2026-12-01', undefined, 18);
    const dec31 = await session(db, YOGA, '2026-12-31');
    await session(db, RUNNING, '2027-01-01');

    const december = await historyMonth(db, 2026, 12);
    expect(december.map((d) => [d.localDate, d.sessions.map((s) => s.id)])).toEqual([
      ['2026-12-01', [dec1, dec1b]],
      ['2026-12-31', [dec31]],
    ]);
    expect(december[0]!.sessions[0]).toMatchObject({ title: 'Yoga', categoryKey: 'mobility' });
    expect(await historyMonth(db, 2027, 1)).toHaveLength(1);
    expect(await historyMonth(db, 2026, 10)).toEqual([]);
  });
});

describe('exerciseHistory', () => {
  test('recent sessions with the best counted set of each', async () => {
    const db = await createTestDb();
    await bench(db, '2026-11-01', [
      [60, 5],
      [65, 3],
    ]);
    await bench(db, '2026-11-03', [
      [100, 5, 'warmup'],
      [62.5, 8],
    ]);
    await session(db, YOGA, '2026-11-04');

    const history = await exerciseHistory(db, BENCH, 5);
    expect(
      history.map((h) => [h.localDate, h.completedSets, h.best?.weightG, h.best?.reps]),
    ).toEqual([
      ['2026-11-03', 1, 62_500, 8],
      ['2026-11-01', 2, 65_000, 3],
    ]);
    expect(await exerciseHistory(db, BENCH, 1)).toHaveLength(1);
    expect(await exerciseHistory(db, 'builtin:exercise:deadlift', 5)).toEqual([]);
  });
});

describe('historyCategories', () => {
  test('only categories with finished sessions, in catalogue order', async () => {
    const db = await createTestDb();
    expect(await historyCategories(db)).toEqual([]);
    await session(db, YOGA, '2026-11-01');
    await session(db, RUNNING, '2026-11-02');
    expect((await historyCategories(db)).map((c) => c.id)).toEqual([
      'builtin:category:running-walking',
      'builtin:category:mobility',
    ]);
  });
});
