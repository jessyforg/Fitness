import path from 'node:path';

import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { createTestDb } from '@/db/testing/createTestDb';
import type { NodeDb } from '@/db/testing/nodeDriver';
import { toLocalDate } from '@/domain/dates';
import { finishSession } from '@/features/sessions';

import { scheduleRoutine, startScheduled } from './scheduleRepository';

const APP_DIR = path.resolve(__dirname, '../../../app');
type TestGlobal = { __fittrackTestDb?: NodeDb };
const testGlobal = globalThis as TestGlobal;
afterEach(() => {
  delete testGlobal.__fittrackTestDb;
});

async function shared() {
  const db = await createTestDb();
  testGlobal.__fittrackTestDb = db;
  return db;
}

describe('today on Home', () => {
  test('lists today’s plan and starts it', async () => {
    const db = await shared();
    await scheduleRoutine(db, 'builtin:routine:mobility-flow', toLocalDate(Date.now()));
    await renderRouter(APP_DIR, { initialUrl: '/' });
    expect(await screen.findByText('Today')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Start Mobility flow' }));
    expect(await screen.findByRole('header', { name: 'Mobility flow' })).toBeOnTheScreen();
  });

  test('a finished plan shows as done', async () => {
    const db = await shared();
    const id = await scheduleRoutine(db, 'builtin:routine:mobility-flow', toLocalDate(Date.now()));
    const session = await startScheduled(db, id, Date.now());
    await finishSession(db, session.id, Date.now());
    await renderRouter(APP_DIR, { initialUrl: '/' });
    expect(await screen.findByText('Mobility flow · done')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Start Mobility flow' })).not.toBeOnTheScreen();
  });

  test('nothing planned shows no Today card', async () => {
    await shared();
    await renderRouter(APP_DIR, { initialUrl: '/' });
    expect(await screen.findByText('Welcome to FitTrack')).toBeOnTheScreen();
    expect(screen.queryByText('Today')).not.toBeOnTheScreen();
  });
});

describe('targets in the tracker', () => {
  test('exercises started from a routine show their target', async () => {
    const db = await shared();
    const id = await scheduleRoutine(
      db,
      'builtin:routine:beginner-full-body-a',
      toLocalDate(Date.now()),
    );
    const session = await startScheduled(db, id, Date.now());
    await renderRouter(APP_DIR, { initialUrl: `/session/${session.id}` });
    expect(await screen.findAllByText('Target: 3 × 8–12')).toHaveLength(3);
    expect(screen.getByText('Target: 3 × 30 s')).toBeOnTheScreen();
  });
});
