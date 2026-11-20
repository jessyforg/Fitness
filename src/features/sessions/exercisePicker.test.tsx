import path from 'node:path';

import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { createTestDb } from '@/db/testing/createTestDb';
import type { NodeDb } from '@/db/testing/nodeDriver';
import { createRoutine, getRoutine } from '@/features/plans/routineRepository';

import { getSessionDetail } from './sessionDetailRepository';
import { startSession } from './sessionRepository';

const APP_DIR = path.resolve(__dirname, '../../../app');

type TestGlobal = { __fittrackTestDb?: NodeDb };
const testGlobal = globalThis as TestGlobal;
afterEach(() => {
  delete testGlobal.__fittrackTestDb;
});

async function openForSession() {
  const db = await createTestDb();
  testGlobal.__fittrackTestDb = db;
  const session = await startSession(db, {
    activityTypeId: 'builtin:activity:weight-training',
    now: Date.now(),
  });
  // Opened from the session, as in the app, so going back after adding has somewhere to go.
  await renderRouter(APP_DIR, { initialUrl: `/session/${session.id}` });
  await fireEvent.press(await screen.findByRole('button', { name: 'Add exercise' }));
  return { db, session };
}

const search = async (text: string) =>
  fireEvent.changeText(await screen.findByLabelText('Search exercises'), text);
const tick = async (name: RegExp) => fireEvent.press(await screen.findByRole('checkbox', { name }));

describe('exercise picker', () => {
  test('rows show the main muscles and equipment; words match in any order', async () => {
    await openForSession();
    await search('bench barbell');
    expect(
      await screen.findByRole('checkbox', { name: /^Barbell bench press, Chest.* · Barbell$/ }),
    ).toBeOnTheScreen();
  });

  test('muscle and equipment filters narrow the list', async () => {
    await openForSession();
    await fireEvent.press(await screen.findByRole('button', { name: 'Chest' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Dumbbell' }));
    expect(await screen.findByText('Dumbbell bench press')).toBeOnTheScreen();
    expect(screen.queryByText('Barbell bench press')).not.toBeOnTheScreen();
  });

  test('tick several, then add them all to the session in the order ticked', async () => {
    const { db, session } = await openForSession();
    const add = () =>
      screen.getByRole('button', { name: /^Add \d exercises?$|^Choose exercises$/ });
    expect(add()).toBeDisabled();

    await search('squat');
    await tick(/^Barbell back squat,/);
    await search('bench');
    await tick(/^Barbell bench press,/);
    await tick(/^Dumbbell bench press,/);
    await tick(/^Dumbbell bench press,/); // ticking again unticks
    expect(screen.getByRole('checkbox', { name: /^Barbell bench press,/ })).toBeChecked();

    await fireEvent.press(screen.getByRole('button', { name: 'Add 2 exercises' }));
    expect(await screen.findByRole('header', { name: 'Barbell back squat' })).toBeOnTheScreen();
    await waitFor(async () =>
      expect((await getSessionDetail(db, session.id))!.exercises.map((e) => e.exerciseId)).toEqual([
        'builtin:exercise:barbell-back-squat',
        'builtin:exercise:barbell-bench-press',
      ]),
    );
  });

  test('adds to a routine with starting targets', async () => {
    const db = await createTestDb();
    testGlobal.__fittrackTestDb = db;
    const result = await createRoutine(
      db,
      { name: 'Push', activityTypeId: 'builtin:activity:weight-training' },
      1,
    );
    if (!result.ok) throw new Error('routine');
    await renderRouter(APP_DIR, { initialUrl: `/routine/edit?id=${result.id}` });
    await fireEvent.press(await screen.findByRole('button', { name: 'Add exercise' }));
    await search('bench');
    await tick(/^Barbell bench press,/);
    await fireEvent.press(screen.getByRole('button', { name: 'Add 1 exercise' }));
    await waitFor(async () =>
      expect((await getRoutine(db, result.id))!.items[0]).toMatchObject({
        exerciseId: 'builtin:exercise:barbell-bench-press',
        targetSets: 3,
      }),
    );
  });

  test('the info button opens how to do the exercise; nothing is added', async () => {
    const { db, session } = await openForSession();
    await search('barbell bench');
    await fireEvent.press(
      await screen.findByRole('button', { name: 'How to do Barbell bench press' }),
    );
    expect(await screen.findByText(/Barbell bench press/)).toBeOnTheScreen();
    expect((await getSessionDetail(db, session.id))!.exercises).toEqual([]);
  });

  test('no match offers to clear the filters', async () => {
    await openForSession();
    await search('zzzz');
    expect(await screen.findByText('No exercises match')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Clear filters' }));
    await waitFor(() => expect(screen.queryByText('No exercises match')).not.toBeOnTheScreen());
    expect(screen.getByLabelText('Search exercises')).toHaveDisplayValue('');
    expect(screen.getAllByRole('checkbox').length).toBeGreaterThan(5);
  });
});
