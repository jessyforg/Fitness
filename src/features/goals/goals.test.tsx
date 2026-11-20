import path from 'node:path';

import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { createTestDb } from '@/db/testing/createTestDb';
import type { NodeDb } from '@/db/testing/nodeDriver';
import { finishSession, startSession } from '@/features/sessions/sessionRepository';

import { listGoals } from './goalRepository';

const APP_DIR = path.resolve(__dirname, '../../../app');

type TestGlobal = { __fittrackTestDb?: NodeDb };
const testGlobal = globalThis as TestGlobal;
afterEach(() => {
  delete testGlobal.__fittrackTestDb;
});

async function setup() {
  const db = await createTestDb();
  testGlobal.__fittrackTestDb = db;
  return db;
}

describe('goals', () => {
  test('create a weekly goal from Profile; progress comes from finished sessions', async () => {
    const db = await setup();
    const s = await startSession(db, { activityTypeId: 'builtin:activity:yoga', now: Date.now() });
    await finishSession(db, s.id, Date.now());

    await renderRouter(APP_DIR, { initialUrl: '/profile' });
    await fireEvent.press(await screen.findByText('Goals'));
    expect(await screen.findByText('No goals yet')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'New goal' }));
    await fireEvent.changeText(await screen.findByLabelText('Target in sessions'), '4');
    await fireEvent.press(screen.getByRole('button', { name: 'Create goal' }));

    expect(await screen.findByText('4 sessions a week')).toBeOnTheScreen();
    expect(screen.getByText('1 session this week')).toBeOnTheScreen();
    expect(await listGoals(db)).toEqual([
      expect.objectContaining({ kind: 'weekly_sessions', targetValue: 4 }),
    ]);
  });

  test('a lifting goal needs an exercise; minutes are stored as seconds', async () => {
    const db = await setup();
    await renderRouter(APP_DIR, { initialUrl: '/goals/edit' });
    await fireEvent.press(await screen.findByRole('button', { name: 'Lift a weight' }));
    await fireEvent.changeText(screen.getByLabelText('Target in kg'), '100');
    await fireEvent.press(screen.getByRole('button', { name: 'Create goal' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Choose an exercise');

    await fireEvent.press(screen.getByRole('button', { name: 'Active minutes a week' }));
    await fireEvent.changeText(screen.getByLabelText('Target in min'), '150');
    await fireEvent.press(screen.getByRole('button', { name: 'Create goal' }));
    await waitFor(async () =>
      expect(await listGoals(db)).toEqual([
        expect.objectContaining({ kind: 'weekly_minutes', targetValue: 9000 }),
      ]),
    );
  });

  test('archiving moves a goal to the archived list, and it can be restored', async () => {
    await setup();
    await renderRouter(APP_DIR, { initialUrl: '/goals' });
    await fireEvent.press(await screen.findByRole('button', { name: 'New goal' }));
    await fireEvent.changeText(await screen.findByLabelText('Target in sessions'), '3');
    await fireEvent.press(screen.getByRole('button', { name: 'Create goal' }));
    await fireEvent.press(await screen.findByText('3 sessions a week'));
    await fireEvent.press(await screen.findByRole('button', { name: 'Archive goal' }));
    expect(await screen.findByText('No goals yet')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Archived goals (1)' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Restore 3 sessions a week' }));
    expect(await screen.findByText('0 sessions this week')).toBeOnTheScreen();
  });
});
