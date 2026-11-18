import path from 'node:path';

import { cleanup, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { createTestDb } from '@/db/testing/createTestDb';
import type { NodeDb } from '@/db/testing/nodeDriver';

import { getActiveSession, getSession, startSession } from './sessionRepository';

const APP_DIR = path.resolve(__dirname, '../../../app');

/** Unmounts the running app and starts it again on the same database: a real restart. */
async function restart(url: string) {
  await cleanup();
  await renderRouter(APP_DIR, { initialUrl: url });
}
const RUNNING = 'builtin:activity:running';

type TestGlobal = { __fittrackTestDb?: NodeDb };
const testGlobal = globalThis as TestGlobal;

/** Shares one database across renders, so a second render behaves like an app restart. */
async function useSharedDb() {
  const db = await createTestDb();
  testGlobal.__fittrackTestDb = db;
  return db;
}

afterEach(() => {
  delete testGlobal.__fittrackTestDb;
});

describe('starting a session from Track', () => {
  test('one tap on an activity starts it and opens the session', async () => {
    const db = await useSharedDb();
    await renderRouter(APP_DIR, { initialUrl: '/track' });
    await fireEvent.press(await screen.findByRole('button', { name: 'Start Running' }));
    expect(await screen.findByRole('header', { name: 'Running' })).toBeOnTheScreen();
    expect(await getActiveSession(db)).toMatchObject({ title: 'Running', status: 'in_progress' });
  });

  test('starting while a session is in progress offers to resume it instead', async () => {
    const db = await useSharedDb();
    await startSession(db, { activityTypeId: RUNNING, now: Date.now() });
    await renderRouter(APP_DIR, { initialUrl: '/track' });
    await fireEvent.press(await screen.findByRole('button', { name: 'Start Weight training' }));
    expect(await screen.findByText('A session is in progress')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Resume it' }));
    expect(await screen.findByRole('header', { name: 'Running' })).toBeOnTheScreen();
    expect(await db.get('SELECT COUNT(*) AS n FROM sessions')).toEqual({ n: 1 });
  });
});

describe('an unfinished session after a restart', () => {
  test('the session bar shows on every tab and opens the session', async () => {
    const db = await useSharedDb();
    await startSession(db, { activityTypeId: RUNNING, now: Date.now() });
    await renderRouter(APP_DIR, { initialUrl: '/' });
    const bar = await screen.findByRole('button', { name: 'Open session in progress: Running' });
    expect(bar).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Plans' }));
    expect(
      await screen.findByRole('button', { name: 'Open session in progress: Running' }),
    ).toBeOnTheScreen();
    await fireEvent.press(
      screen.getByRole('button', { name: 'Open session in progress: Running' }),
    );
    expect(await screen.findByRole('header', { name: 'Running' })).toBeOnTheScreen();
  });

  test('Home offers resume, finish or discard, and it survives another restart', async () => {
    const db = await useSharedDb();
    await startSession(db, { activityTypeId: RUNNING, now: Date.now() });
    await renderRouter(APP_DIR, { initialUrl: '/' });
    expect(await screen.findByText('Unfinished session')).toBeOnTheScreen();
    await restart('/');
    expect(await screen.findByText('Unfinished session')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Resume' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Finish' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Discard' })).toBeOnTheScreen();
  });

  test('discarding from Home asks first, then clears the card and the bar', async () => {
    const db = await useSharedDb();
    const s = await startSession(db, { activityTypeId: RUNNING, now: Date.now() });
    await renderRouter(APP_DIR, { initialUrl: '/' });
    await fireEvent.press(await screen.findByRole('button', { name: 'Discard' }));
    expect(screen.getByText('Discard this session?')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Discard session' }));
    expect(await screen.findByText('Welcome to FitTrack')).toBeOnTheScreen();
    expect(screen.queryByText('Unfinished session')).not.toBeOnTheScreen();
    expect(
      screen.queryByRole('button', { name: /Open session in progress/ }),
    ).not.toBeOnTheScreen();
    expect((await getSession(db, s.id))?.status).toBe('discarded');
  });

  test('finishing from Home asks first, then saves it as completed', async () => {
    const db = await useSharedDb();
    const s = await startSession(db, { activityTypeId: RUNNING, now: Date.now() - 60_000 });
    await renderRouter(APP_DIR, { initialUrl: '/' });
    await fireEvent.press(await screen.findByRole('button', { name: 'Finish' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Finish session' }));
    expect((await getSession(db, s.id))?.status).toBe('completed');
  });
});
