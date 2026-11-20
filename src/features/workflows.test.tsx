/**
 * End-to-end workflows (roadmap Phase 8): each test drives the real app routes the way a person
 * would, across screens, against a real (in-memory) SQLite database. Only the phone's file
 * system is replaced (see data/files.ts); everything else is the app as it ships.
 */
import path from 'node:path';

import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { createTestDb } from '@/db/testing/createTestDb';
import type { NodeDb } from '@/db/testing/nodeDriver';
import { toLocalDate } from '@/domain/dates';

import { pickTextFile, shareTextFile } from './data/files';
import { activeGoalProgress, createGoal } from './goals/goalRepository';
import { listHistory } from './insights/historyRepository';
import { scheduleRoutine } from './plans/scheduleRepository';
import { currentRecords } from './sessions/recordRepository';

jest.mock('./data/files', () => ({ shareTextFile: jest.fn(), pickTextFile: jest.fn() }));
const share = jest.mocked(shareTextFile);
const pick = jest.mocked(pickTextFile);

const APP_DIR = path.resolve(__dirname, '../../app');

type TestGlobal = { __fittrackTestDb?: NodeDb };
const testGlobal = globalThis as TestGlobal;

async function freshInstall(): Promise<NodeDb> {
  const db = await createTestDb();
  testGlobal.__fittrackTestDb = db;
  return db;
}

afterEach(() => {
  delete testGlobal.__fittrackTestDb;
  share.mockReset();
  pick.mockReset();
});

const tab = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

async function finishSession() {
  await fireEvent.press(await screen.findByRole('button', { name: 'Finish' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Finish session' }));
  expect(await screen.findByText('Saved to your history')).toBeOnTheScreen();
}

async function logBenchWorkout() {
  await fireEvent.press(await screen.findByText('Weight training'));
  await fireEvent.press(await screen.findByRole('button', { name: 'Add exercise' }));
  await fireEvent.changeText(await screen.findByLabelText('Search exercises'), 'barbell bench');
  await fireEvent.press(await screen.findByText('Barbell bench press'));
  await fireEvent.press(screen.getByRole('button', { name: 'Add 1 exercise' }));
  await fireEvent.changeText(
    await screen.findByLabelText('Barbell bench press set 1 weight in kg'),
    '60',
  );
  await fireEvent.changeText(screen.getByLabelText('Barbell bench press set 1 reps'), '5');
  await fireEvent.press(screen.getByRole('checkbox', { name: 'Barbell bench press set 1 done' }));
  await finishSession();
}

test('first workout: track, log sets, finish, then see it in history, records and home', async () => {
  const db = await freshInstall();
  await renderRouter(APP_DIR, { initialUrl: '/track' });
  await logBenchWorkout();
  expect(await screen.findByText('New records')).toBeOnTheScreen();

  // The app is closed and opened again: everything comes from SQLite.
  await renderRouter(APP_DIR, { initialUrl: '/' });
  expect(await screen.findByText('Recent activity')).toBeOnTheScreen();
  expect(await screen.findByText('Barbell bench press · Heaviest weight')).toBeOnTheScreen();

  await tab('Insights');
  await fireEvent.press(await screen.findByRole('button', { name: 'History' }));
  await fireEvent.press(await screen.findByText('Weight training'));
  expect(await screen.findByText('Saved to your history')).toBeOnTheScreen();

  const [entry] = await listHistory(db, { limit: 5 });
  expect(entry).toMatchObject({ completedSets: 1, volumeG: 300_000 });
  const records = await currentRecords(db, 'builtin:exercise:barbell-bench-press');
  expect(records.find((r) => r.kind === 'max_weight')?.value).toBe(60_000);
});

test('a run reaches a distance goal and shows on the home screen', async () => {
  const db = await freshInstall();
  const today = toLocalDate(Date.now());
  await createGoal(db, { kind: 'single_distance', targetValue: 5000, startDate: today }, 1);

  await renderRouter(APP_DIR, { initialUrl: '/track' });
  await fireEvent.press(await screen.findByText('Running'));
  await fireEvent.changeText(await screen.findByLabelText('Distance in km'), '5.2');
  await fireEvent.changeText(screen.getByLabelText('Duration in minutes'), '28');
  await finishSession();

  await renderRouter(APP_DIR, { initialUrl: '/' });
  expect(await screen.findByText('Achieved')).toBeOnTheScreen();
  // Achievement is computed from the session, never stored (docs/DATABASE_SCHEMA.md).
  const [goal] = await activeGoalProgress(db, today);
  expect(goal?.progress).toMatchObject({ achieved: true, current: 5200 });
});

test('a planned routine is started from Today and marked done', async () => {
  const db = await freshInstall();
  await scheduleRoutine(db, 'builtin:routine:mobility-flow', toLocalDate(Date.now()));

  await renderRouter(APP_DIR, { initialUrl: '/' });
  await fireEvent.press(await screen.findByRole('button', { name: 'Start Mobility flow' }));
  await finishSession();

  await renderRouter(APP_DIR, { initialUrl: '/' });
  expect(await screen.findByText('Mobility flow · done')).toBeOnTheScreen();
  const scheduled = await db.get<{ status: string; session_id: string | null }>(
    'SELECT status, session_id FROM scheduled_activities',
  );
  expect(scheduled).toMatchObject({ status: 'completed', session_id: expect.any(String) });
});

test('data safety: back up, reset, restore, and the workout and its records come back', async () => {
  const db = await freshInstall();
  await renderRouter(APP_DIR, { initialUrl: '/track' });
  await logBenchWorkout();

  await renderRouter(APP_DIR, { initialUrl: '/data' });
  await fireEvent.press(await screen.findByRole('button', { name: 'Save a backup' }));
  await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
  const backupText = share.mock.calls[0]![1];

  await fireEvent.changeText(screen.getByLabelText('Type RESET to confirm'), 'RESET');
  await fireEvent.press(screen.getByRole('button', { name: 'Delete all data' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Delete everything' }));
  expect(await screen.findByText(/All data was deleted/)).toBeOnTheScreen();
  expect(await listHistory(db, { limit: 5 })).toEqual([]);

  pick.mockResolvedValue({ name: 'backup.json', text: backupText });
  await fireEvent.press(screen.getByRole('button', { name: 'Restore from a backup' }));
  await fireEvent.press(await screen.findByRole('button', { name: 'Restore' }));
  expect(await screen.findByText(/^Restored the backup/)).toBeOnTheScreen();

  await act(async () => {}); // let live queries refresh after the restore notification
  await renderRouter(APP_DIR, { initialUrl: '/' });
  expect(await screen.findByText('Barbell bench press · Heaviest weight')).toBeOnTheScreen();
  expect(await listHistory(db, { limit: 5 })).toHaveLength(1);
});
