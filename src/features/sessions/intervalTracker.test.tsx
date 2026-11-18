import path from 'node:path';

import { cleanup, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { createTestDb } from '@/db/testing/createTestDb';
import type { NodeDb } from '@/db/testing/nodeDriver';

import { addSessionExercise, getSessionDetail } from './sessionDetailRepository';
import { startSession } from './sessionRepository';

const APP_DIR = path.resolve(__dirname, '../../../app');
type TestGlobal = { __fittrackTestDb?: NodeDb };
const testGlobal = globalThis as TestGlobal;
afterEach(() => {
  delete testGlobal.__fittrackTestDb;
});

async function hiitSession() {
  const db = await createTestDb();
  testGlobal.__fittrackTestDb = db;
  const session = await startSession(db, {
    activityTypeId: 'builtin:activity:hiit',
    now: Date.now(),
  });
  return { db, session };
}

async function setUpAndStart(rounds = '3', work = '40', rest = '20') {
  await fireEvent.changeText(await screen.findByLabelText('Rounds'), rounds);
  await fireEvent.changeText(screen.getByLabelText('Work in seconds'), work);
  await fireEvent.changeText(screen.getByLabelText('Rest in seconds'), rest);
  await fireEvent.press(screen.getByRole('button', { name: 'Start timer' }));
}

describe('interval tracker', () => {
  test('setting up and starting shows the countdown for round 1', async () => {
    const { db, session } = await hiitSession();
    await renderRouter(APP_DIR, { initialUrl: `/session/${session.id}` });
    await setUpAndStart();
    expect(await screen.findByText('Work')).toBeOnTheScreen();
    expect(screen.getByText('0:40')).toBeOnTheScreen();
    expect(screen.getByText('Round 1 of 3')).toBeOnTheScreen();
    expect((await getSessionDetail(db, session.id))?.intervals).toMatchObject({
      rounds: 3,
      workS: 40,
      restS: 20,
    });
  });

  test('a paused timer stays paused after a restart and resumes', async () => {
    const { session } = await hiitSession();
    await renderRouter(APP_DIR, { initialUrl: `/session/${session.id}` });
    await setUpAndStart();
    await fireEvent.press(await screen.findByRole('button', { name: 'Pause' }));
    expect(await screen.findByText('Paused')).toBeOnTheScreen();

    await cleanup();
    await renderRouter(APP_DIR, { initialUrl: `/session/${session.id}` });
    expect(await screen.findByText('Paused')).toBeOnTheScreen();
    expect(screen.getByText('0:40')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Resume' }));
    expect(await screen.findByRole('button', { name: 'Pause' })).toBeOnTheScreen();
  });

  test('skip moves from work to rest', async () => {
    const { session } = await hiitSession();
    await renderRouter(APP_DIR, { initialUrl: `/session/${session.id}` });
    await setUpAndStart();
    await fireEvent.press(await screen.findByRole('button', { name: 'Skip to next phase' }));
    expect(await screen.findByText('Rest')).toBeOnTheScreen();
    expect(screen.getByText('0:20')).toBeOnTheScreen();
  });

  test('exercises can be ticked off for the current round', async () => {
    const { db, session } = await hiitSession();
    await addSessionExercise(db, session.id, 'builtin:exercise:burpee');
    await renderRouter(APP_DIR, { initialUrl: `/session/${session.id}` });
    await setUpAndStart();
    const box = await screen.findByRole('checkbox', { name: 'Burpee done in round 1' });
    await fireEvent.press(box);
    expect(
      await screen.findByRole('checkbox', { name: 'Burpee done in round 1', checked: true }),
    ).toBeOnTheScreen();
    const sets = (await getSessionDetail(db, session.id))!.exercises[0]!.sets;
    expect(sets.some((s) => s.roundNo === 1 && s.completedAt !== null)).toBe(true);
  });

  test('the summary shows rounds completed', async () => {
    const { session } = await hiitSession();
    await renderRouter(APP_DIR, { initialUrl: `/session/${session.id}` });
    await setUpAndStart();
    await fireEvent.press(await screen.findByRole('button', { name: 'Skip to next phase' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Finish' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Finish session' }));
    expect(await screen.findByText('Saved to your history')).toBeOnTheScreen();
    expect(screen.getByText('1 of 3')).toBeOnTheScreen();
  });

  test('invalid settings show a message instead of starting', async () => {
    const { session } = await hiitSession();
    await renderRouter(APP_DIR, { initialUrl: `/session/${session.id}` });
    await setUpAndStart('0');
    expect(await screen.findByText('Rounds must be 1–100')).toBeOnTheScreen();
  });
});
