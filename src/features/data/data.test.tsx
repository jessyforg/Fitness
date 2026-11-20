import path from 'node:path';

import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { createTestDb } from '@/db/testing/createTestDb';
import type { NodeDb } from '@/db/testing/nodeDriver';
import { addMeasurement, listMeasurements } from '@/features/body/bodyRepository';
import { finishSession, startSession } from '@/features/sessions/sessionRepository';

import { exportBackup } from './dataRepository';
import { pickTextFile, shareTextFile } from './files';

jest.mock('./files', () => ({ shareTextFile: jest.fn(), pickTextFile: jest.fn() }));
const share = jest.mocked(shareTextFile);
const pick = jest.mocked(pickTextFile);

const APP_DIR = path.resolve(__dirname, '../../../app');

type TestGlobal = { __fittrackTestDb?: NodeDb };
const testGlobal = globalThis as TestGlobal;
afterEach(() => {
  delete testGlobal.__fittrackTestDb;
  share.mockReset();
  pick.mockReset();
});

async function setup() {
  const db = await createTestDb();
  testGlobal.__fittrackTestDb = db;
  const s = await startSession(db, { activityTypeId: 'builtin:activity:yoga', now: Date.now() });
  await finishSession(db, s.id, Date.now());
  await addMeasurement(db, { metric: 'weight', value: 80_000, localDate: '2026-11-01' }, 1);
  return db;
}

test('save a backup shares a JSON file of every table', async () => {
  await setup();
  await renderRouter(APP_DIR, { initialUrl: '/data' });
  await fireEvent.press(await screen.findByRole('button', { name: 'Save a backup' }));
  await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
  const [name, text, mime] = share.mock.calls[0]!;
  expect(name).toMatch(/^fittrack-backup-\d{4}-\d{2}-\d{2}\.json$/);
  expect(mime).toBe('application/json');
  expect(JSON.parse(text).tables.body_measurements).toHaveLength(1);
});

test('restoring a valid backup asks first, then replaces the data', async () => {
  const source = await setup();
  const backup = JSON.stringify(await exportBackup(source, Date.UTC(2026, 10, 15, 12)));
  const db = await createTestDb();
  testGlobal.__fittrackTestDb = db;
  pick.mockResolvedValue({ name: 'b.json', text: backup });

  await renderRouter(APP_DIR, { initialUrl: '/data' });
  await fireEvent.press(await screen.findByRole('button', { name: 'Restore from a backup' }));
  expect(await screen.findByText('Replace all data with this backup?')).toBeOnTheScreen();
  expect(
    screen.getByText(/Backup from Sun 15 Nov: 1 finished session, 1 measurements, 0 goals/),
  ).toBeOnTheScreen();
  expect(await listMeasurements(db)).toEqual([]); // nothing written before confirming
  await fireEvent.press(screen.getByRole('button', { name: 'Restore' }));
  expect(await screen.findByText('Restored the backup from Sun 15 Nov.')).toBeOnTheScreen();
  expect(await listMeasurements(db)).toHaveLength(1);
});

test('a file that is not a backup is refused with the reason, and nothing changes', async () => {
  const db = await setup();
  pick.mockResolvedValue({ name: 'notes.txt', text: 'shopping list' });
  await renderRouter(APP_DIR, { initialUrl: '/data' });
  await fireEvent.press(await screen.findByRole('button', { name: 'Restore from a backup' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(/not a FitTrack backup/);
  expect(await listMeasurements(db)).toHaveLength(1);
});

test('cancelling the file picker does nothing', async () => {
  await setup();
  pick.mockResolvedValue(null);
  await renderRouter(APP_DIR, { initialUrl: '/data' });
  await fireEvent.press(await screen.findByRole('button', { name: 'Restore from a backup' }));
  await waitFor(() => expect(pick).toHaveBeenCalled());
  expect(screen.queryByText('Replace all data with this backup?')).not.toBeOnTheScreen();
  expect(screen.queryByRole('alert')).not.toBeOnTheScreen();
});

test('CSV export shares a spreadsheet file', async () => {
  await setup();
  await renderRouter(APP_DIR, { initialUrl: '/data' });
  await fireEvent.press(await screen.findByRole('button', { name: 'Body measurements (CSV)' }));
  await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
  const [name, text, mime] = share.mock.calls[0]!;
  expect(name).toMatch(/^fittrack-body-.*\.csv$/);
  expect(mime).toBe('text/csv');
  expect(text).toContain('Body weight,80,kg');
});

test('reset needs the word RESET and a second confirmation', async () => {
  const db = await setup();
  await renderRouter(APP_DIR, { initialUrl: '/data' });
  const button = await screen.findByRole('button', { name: 'Delete all data' });
  expect(button).toBeDisabled();
  await fireEvent.changeText(screen.getByLabelText('Type RESET to confirm'), 'reset');
  await fireEvent.press(screen.getByRole('button', { name: 'Delete all data' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Delete everything' }));
  expect(await screen.findByText(/All data was deleted/)).toBeOnTheScreen();
  expect(await listMeasurements(db)).toEqual([]);
});
