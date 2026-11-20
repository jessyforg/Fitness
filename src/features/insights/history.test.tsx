import path from 'node:path';

import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { createTestDb } from '@/db/testing/createTestDb';
import type { NodeDb } from '@/db/testing/nodeDriver';
import { toLocalDate } from '@/domain/dates';
import { currentRecords } from '@/features/sessions/recordRepository';
import {
  addSessionExercise,
  getSessionDetail,
  setCompleted,
  updateSessionFields,
  updateSet,
} from '@/features/sessions/sessionDetailRepository';
import { finishSession, startSession } from '@/features/sessions/sessionRepository';

const APP_DIR = path.resolve(__dirname, '../../../app');
const BENCH = 'builtin:exercise:barbell-bench-press';
const DAY = 86_400_000;

type TestGlobal = { __fittrackTestDb?: NodeDb };
const testGlobal = globalThis as TestGlobal;
afterEach(() => {
  delete testGlobal.__fittrackTestDb;
});

/** Insights opens on Progress; these tests are about the History list. */
async function openHistory() {
  await fireEvent.press(await screen.findByRole('button', { name: 'History' }));
}

async function setup() {
  const db = await createTestDb();
  testGlobal.__fittrackTestDb = db;
  return db;
}

/** A finished bench session `daysAgo` days ago with one 5-rep set. */
async function bench(db: NodeDb, daysAgo: number, kg: number, notes?: string) {
  const start = Date.now() - daysAgo * DAY - 3_600_000;
  const s = await startSession(db, {
    activityTypeId: 'builtin:activity:weight-training',
    now: start,
  });
  await addSessionExercise(db, s.id, BENCH);
  const [set] = (await getSessionDetail(db, s.id))!.exercises[0]!.sets;
  await updateSet(db, set!.id, { weightG: kg * 1000, reps: 5 });
  await setCompleted(db, set!.id, start + 60_000);
  if (notes) await updateSessionFields(db, s.id, { notes });
  await finishSession(db, s.id, start + 1_800_000);
  return s.id;
}

async function run(db: NodeDb, daysAgo: number) {
  const start = Date.now() - daysAgo * DAY - 3_600_000;
  const s = await startSession(db, { activityTypeId: 'builtin:activity:running', now: start });
  await finishSession(db, s.id, start + 1_200_000);
  return s.id;
}

describe('history list', () => {
  test('lists finished sessions with what they contained, and searches title and notes', async () => {
    const db = await setup();
    await bench(db, 2, 60, 'felt strong');
    await run(db, 1);
    await renderRouter(APP_DIR, { initialUrl: '/insights' });
    await openHistory();

    expect(await screen.findByText('Running')).toBeOnTheScreen();
    expect(screen.getByText('Weight training')).toBeOnTheScreen();
    expect(screen.getByText(/1 set · 300 kg · 3 records/)).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Search history'), 'strong');
    expect(await screen.findByText('Weight training')).toBeOnTheScreen();
    expect(screen.queryByText('Running')).not.toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('Search history'), 'swimming');
    expect(await screen.findByText('No sessions match')).toBeOnTheScreen();
  });

  test('the category filter narrows the list', async () => {
    const db = await setup();
    await bench(db, 2, 60);
    await run(db, 1);
    await renderRouter(APP_DIR, { initialUrl: '/insights' });
    await openHistory();
    await fireEvent.press(await screen.findByRole('button', { name: 'Running and walking' }));
    expect(screen.queryByText('Weight training')).not.toBeOnTheScreen();
    expect(screen.getByText('Running')).toBeOnTheScreen();
  });

  test('a row opens the session summary with its records', async () => {
    const db = await setup();
    await bench(db, 1, 60);
    await renderRouter(APP_DIR, { initialUrl: '/insights' });
    await openHistory();
    await fireEvent.press(await screen.findByText('Weight training'));
    expect(await screen.findByText('Saved to your history')).toBeOnTheScreen();
    expect(await screen.findByText('New records')).toBeOnTheScreen();
    expect(screen.getByText('Barbell bench press · Heaviest weight')).toBeOnTheScreen();
  });
});

describe('history calendar', () => {
  test('marks days with sessions; choosing one lists them; other months are honest', async () => {
    const db = await setup();
    const id = await run(db, 0);
    const date = (await getSessionDetail(db, id))!.localDate;
    await renderRouter(APP_DIR, { initialUrl: '/insights' });
    await fireEvent.press(await screen.findByRole('button', { name: 'Calendar' }));
    // In the first hour of a month the session (an hour ago) is in the previous month.
    if (date.slice(0, 7) !== toLocalDate(Date.now()).slice(0, 7)) {
      await fireEvent.press(screen.getByRole('button', { name: 'Previous month' }));
    }

    const day = await screen.findByRole('button', { name: /, 1 session$/ });
    await fireEvent.press(day);
    expect(await screen.findByText('Running')).toBeOnTheScreen();

    // Twelve months back there is nothing, and it says so.
    for (let i = 0; i < 12; i++) {
      await fireEvent.press(screen.getByRole('button', { name: 'Previous month' }));
    }
    expect(await screen.findByText(/^No sessions in /)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /, 1 session$/ })).not.toBeOnTheScreen();
  });
});

describe('editing and deleting a finished session', () => {
  test('editing a set down moves the record back to the earlier session', async () => {
    const db = await setup();
    await bench(db, 2, 60);
    const later = await bench(db, 1, 65);
    await renderRouter(APP_DIR, { initialUrl: `/session/${later}` });

    await fireEvent.press(await screen.findByRole('button', { name: 'Edit session' }));
    await fireEvent.changeText(
      await screen.findByLabelText('Barbell bench press set 1 weight in kg'),
      '55',
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Done editing' }));

    expect(await screen.findByText('55 kg × 5')).toBeOnTheScreen();
    expect(screen.queryByText('New records')).not.toBeOnTheScreen();
    const records = await currentRecords(db, BENCH);
    expect(records.find((r) => r.kind === 'max_weight')?.value).toBe(60_000);
  });

  test('deleting asks first, then the session leaves history and its records', async () => {
    const db = await setup();
    await bench(db, 2, 60);
    const later = await bench(db, 1, 65);
    await renderRouter(APP_DIR, { initialUrl: `/session/${later}` });

    await fireEvent.press(await screen.findByRole('button', { name: 'Delete from history' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Delete session' }));

    expect((await getSessionDetail(db, later))?.status).toBe('discarded');
    const records = await currentRecords(db, BENCH);
    expect(records.find((r) => r.kind === 'max_weight')?.value).toBe(60_000);
  });
});

describe('exercise detail', () => {
  test('shows your records and recent sessions once logged', async () => {
    const db = await setup();
    await bench(db, 2, 60);
    await bench(db, 1, 65);
    await renderRouter(APP_DIR, { initialUrl: `/library/${encodeURIComponent(BENCH)}` });

    const records = await screen.findByText('Your records');
    expect(records).toBeOnTheScreen();
    expect(screen.getByText('Heaviest weight')).toBeOnTheScreen();
    expect(screen.getByText('65 kg')).toBeOnTheScreen();
    expect(screen.getByText('Recent sessions')).toBeOnTheScreen();
    expect(screen.getByText('Best 65 kg × 5 · 1 set')).toBeOnTheScreen();
    expect(screen.getByText('Best 60 kg × 5 · 1 set')).toBeOnTheScreen();
  });

  test('an exercise never logged shows no records section', async () => {
    await setup();
    await renderRouter(APP_DIR, { initialUrl: `/library/${encodeURIComponent(BENCH)}` });
    expect(await screen.findByText('How to do it')).toBeOnTheScreen();
    expect(screen.queryByText('Your records')).not.toBeOnTheScreen();
  });
});
