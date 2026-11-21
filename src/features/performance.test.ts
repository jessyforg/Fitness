/**
 * Performance check on five years of generated training (roadmap Phase 8). Each screen query
 * runs against ~1 150 sessions and ~20 000 sets and must stay well inside its budget. The budgets
 * are for Node on a desktop; a phone is several times slower, so they are set low enough that
 * the phone stays responsive. Query plans are checked too: the hot queries must use an index.
 */
import { generateHistory, type GeneratedHistory } from '@/db/testing/generateHistory';
import { createTestDb } from '@/db/testing/createTestDb';
import type { NodeDb } from '@/db/testing/nodeDriver';
import { addDays } from '@/domain/dates';

import { addMeasurement, listMeasurements } from './body/bodyRepository';
import { exportBackup, restoreBackup, sessionsCsv, setsCsv } from './data/dataRepository';
import { activeGoalProgress, createGoal } from './goals/goalRepository';
import {
  cardioActivities,
  cardioSeries,
  loggedExercises,
  sessionFacts,
  strengthSeries,
} from './insights/analyticsRepository';
import { exerciseHistory, historyMonth, listHistory } from './insights/historyRepository';
import { currentRecords, rebuildRecords, recentRecords } from './sessions/recordRepository';
import {
  addSessionExercise,
  addSet,
  getSessionDetail,
  previousPerformance,
  setCompleted,
  updateSet,
} from './sessions/sessionDetailRepository';
import { finishSession, startSession } from './sessions/sessionRepository';

const TODAY = '2026-11-20';
const NOW = new Date(2026, 10, 20, 12).getTime();
const UNITS = { weight: 'kg', distance: 'km' } as const;

let db: NodeDb;
let history: GeneratedHistory;
const timings: [string, number][] = [];

/**
 * Times `fn` against its budget. The full suite runs many test files at once, so a single run
 * can be slowed by other workers (a 4 ms query once measured 143 ms). Reads are therefore timed
 * `runs` times and the fastest counts; writes cannot be repeated, so they run once and their
 * budgets leave room for that noise (they take about 1 ms on their own).
 */
async function timed<T>(
  name: string,
  budgetMs: number,
  fn: () => Promise<T>,
  runs = 5,
): Promise<T> {
  let best = Infinity;
  let result!: T;
  for (let i = 0; i < runs; i++) {
    const start = performance.now();
    result = await fn();
    best = Math.min(best, performance.now() - start);
  }
  timings.push([name, Math.round(best)]);
  if (best > budgetMs) {
    throw new Error(`${name} took ${Math.round(best)} ms at best (budget ${budgetMs} ms)`);
  }
  return result;
}

/** A write: run once, with a budget that tolerates a busy machine. */
const timedWrite = <T>(name: string, budgetMs: number, fn: () => Promise<T>) =>
  timed(name, budgetMs, fn, 1);

beforeAll(async () => {
  db = await createTestDb();
  history = await generateHistory(db, { until: addDays(TODAY, -1), years: 5 });
  await rebuildRecords(db, {
    exerciseIds: history.exerciseIds,
    activityTypeIds: history.cardioTypeIds,
  });
}, 120_000);

afterAll(() => {
  db.close();
  // A readable report when run with --verbose; the numbers vary by machine.
  process.stdout.write(
    `\nPerformance (${history.sessions} sessions, ${history.sets} sets, ${history.measurements} measurements):\n` +
      timings.map(([n, ms]) => `  ${String(ms).padStart(5)} ms  ${n}`).join('\n') +
      '\n',
  );
});

test('the generated history is several years of real-looking data', () => {
  expect(history.sessions).toBeGreaterThan(1000);
  expect(history.sets).toBeGreaterThan(15_000);
  expect(history.measurements).toBeGreaterThan(1000);
});

test('history list, paging, search and calendar', async () => {
  const page = await timed('history: first page', 100, () => listHistory(db, { limit: 20 }));
  expect(page).toHaveLength(20);
  const last = page.at(-1)!;
  await timed('history: next page', 100, () =>
    listHistory(db, { limit: 20, before: { startedAt: last.startedAt, id: last.id } }),
  );
  await timed('history: search', 150, () => listHistory(db, { limit: 20, query: 'strong' }));
  const month = await timed('history: calendar month', 50, () => historyMonth(db, 2026, 10));
  expect(month.length).toBeGreaterThan(5);
});

test('insights and home', async () => {
  const facts = await timed('analytics: all session facts', 150, () => sessionFacts(db));
  expect(facts.length).toBe(history.sessions);
  const lifts = await timed('analytics: logged exercises', 150, () => loggedExercises(db));
  await timed('analytics: strength series', 150, () => strengthSeries(db, lifts[0]!.id));
  const cardio = await timed('analytics: cardio activities', 100, () => cardioActivities(db));
  await timed('analytics: cardio series', 100, () => cardioSeries(db, cardio[0]!.id));
  await timed('records: recent', 50, () => recentRecords(db, NOW - 30 * 86_400_000, 5));
  await timed('records: current for an exercise', 50, () => currentRecords(db, lifts[0]!.id));
  await timed('exercise history', 100, () => exerciseHistory(db, lifts[0]!.id, 10));
  await timed('body: all weights', 100, () => listMeasurements(db, 'weight'));

  await createGoal(db, { kind: 'weekly_sessions', targetValue: 4, startDate: TODAY }, NOW);
  await createGoal(
    db,
    { kind: 'exercise_record', targetValue: 150_000, exerciseId: lifts[0]!.id, startDate: TODAY },
    NOW,
  );
  await timed('goals: active progress', 150, () => activeGoalProgress(db, TODAY));
});

test('logging and finishing a session stays quick with years of history', async () => {
  const lifts = await loggedExercises(db);
  const strengthType = await db.get<{ activity_type_id: string }>(
    "SELECT activity_type_id FROM sessions WHERE title = 'Upper body' LIMIT 1",
  );
  const session = await startSession(db, {
    activityTypeId: strengthType!.activity_type_id,
    now: NOW,
  });
  const seId = await timedWrite('session: add exercise', 200, () =>
    addSessionExercise(db, session.id, lifts[0]!.id),
  );
  await timed('session: previous performance', 50, () =>
    previousPerformance(db, lifts[0]!.id, session.id),
  );
  const setId = await timedWrite('session: add set', 200, () => addSet(db, seId));
  await timedWrite('session: update set', 200, () =>
    updateSet(db, setId, { reps: 5, weightG: 100_000 }),
  );
  await timedWrite('session: complete set', 200, () => setCompleted(db, setId, NOW + 60_000));
  await timed('session: load detail', 50, () => getSessionDetail(db, session.id));
  // Finishing rebuilds the exercise's whole record timeline inside the transaction.
  await timedWrite('session: finish (rebuilds records)', 500, () =>
    finishSession(db, session.id, NOW + 3_600_000),
  );
  await timedWrite('body: add measurement', 200, () =>
    addMeasurement(db, { metric: 'weight', value: 80_000, localDate: TODAY }, NOW),
  );
});

test('backup, restore and CSV export of five years', async () => {
  const backup = await timed('data: export backup', 1000, () => exportBackup(db, NOW), 2);
  const text = JSON.stringify(backup);
  expect(text.length).toBeLessThan(20 * 1024 * 1024);
  await timedWrite('data: restore backup', 5000, () => restoreBackup(db, backup));
  await timed('data: sessions CSV', 500, () => sessionsCsv(db, UNITS), 2);
  await timed('data: sets CSV', 1000, () => setsCsv(db, UNITS), 2);
}, 60_000);

test('hot queries use indexes, not full scans of sets', async () => {
  const plan = async (sql: string, params: (string | number)[] = []) =>
    (await db.all<{ detail: string }>(`EXPLAIN QUERY PLAN ${sql}`, params))
      .map((r) => r.detail)
      .join('\n');
  const setsByExercise = await plan(
    `SELECT ss.id FROM session_sets ss
     JOIN session_exercises se ON se.id = ss.session_exercise_id
     JOIN sessions s ON s.id = se.session_id
     WHERE se.exercise_id = ? AND s.status = 'completed'`,
    ['x'],
  );
  expect(setsByExercise).not.toMatch(/SCAN (ss|session_sets)\b/);
  const month = await plan(
    "SELECT id FROM sessions s WHERE s.status = 'completed' AND s.local_date >= ? AND s.local_date < ?",
    ['2026-10-01', '2026-11-01'],
  );
  expect(month).toMatch(/USING INDEX sessions_status_date/);
  // History pages read sessions in order from the index and stop at the page size.
  const newest = await plan(
    "SELECT id FROM sessions s WHERE s.status = 'completed' ORDER BY s.started_at DESC, s.id DESC LIMIT 20",
  );
  expect(newest).toMatch(/sessions_status_started/);
  expect(newest).not.toMatch(/TEMP B-TREE FOR ORDER BY/);
});
