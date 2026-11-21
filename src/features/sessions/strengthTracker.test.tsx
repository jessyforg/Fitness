import path from 'node:path';

import { cleanup, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { createTestDb } from '@/db/testing/createTestDb';
import type { NodeDb } from '@/db/testing/nodeDriver';
import { setPreferences } from '@/features/profile/preferencesRepository';

import {
  addSessionExercise,
  getSessionDetail,
  setCompleted,
  updateSet,
} from './sessionDetailRepository';
import { finishSession, startSession } from './sessionRepository';

const APP_DIR = path.resolve(__dirname, '../../../app');

/** Unmounts the running app and starts it again on the same database: a real restart. */
async function restart(url: string) {
  await cleanup();
  await renderRouter(APP_DIR, { initialUrl: url });
}
const WEIGHTS = 'builtin:activity:weight-training';
const BENCH = 'builtin:exercise:barbell-bench-press';
const ASSISTED = 'builtin:exercise:assisted-pull-up';
const PLANK = 'builtin:exercise:plank';

type TestGlobal = { __fittrackTestDb?: NodeDb };
const testGlobal = globalThis as TestGlobal;
afterEach(() => {
  delete testGlobal.__fittrackTestDb;
});

async function sessionWith(...exerciseIds: string[]) {
  const db = await createTestDb();
  testGlobal.__fittrackTestDb = db;
  const session = await startSession(db, { activityTypeId: WEIGHTS, now: Date.now() });
  for (const id of exerciseIds) await addSessionExercise(db, session.id, id);
  return { db, session };
}

const firstSet = async (db: NodeDb, sessionId: string) =>
  (await getSessionDetail(db, sessionId))!.exercises[0]!.sets;

describe('strength tracker', () => {
  test('adds an exercise from the picker', async () => {
    const { db, session } = await sessionWith();
    await renderRouter(APP_DIR, { initialUrl: `/session/${session.id}` });
    await fireEvent.press(await screen.findByRole('button', { name: 'Add exercise' }));
    await fireEvent.changeText(await screen.findByLabelText('Search exercises'), 'barbell bench');
    await fireEvent.press(await screen.findByText('Barbell bench press'));
    await fireEvent.press(screen.getByRole('button', { name: 'Add 1 exercise' }));
    expect(await screen.findByRole('header', { name: 'Barbell bench press' })).toBeOnTheScreen();
    expect((await getSessionDetail(db, session.id))!.exercises).toHaveLength(1);
  });

  test('logs weight and reps as they are typed and survives a restart', async () => {
    const { db, session } = await sessionWith(BENCH);
    await renderRouter(APP_DIR, { initialUrl: `/session/${session.id}` });
    await fireEvent.changeText(
      await screen.findByLabelText('Barbell bench press set 1 weight in kg'),
      '60',
    );
    await fireEvent.changeText(screen.getByLabelText('Barbell bench press set 1 reps'), '8');
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Barbell bench press set 1 done' }));

    const sets = await firstSet(db, session.id);
    expect(sets[0]).toMatchObject({ weightG: 60_000, reps: 8 });
    expect(sets[0]!.completedAt).not.toBeNull();

    await restart(`/session/${session.id}`);
    expect(
      await screen.findByLabelText('Barbell bench press set 1 weight in kg'),
    ).toHaveDisplayValue('60');
    expect(screen.getByLabelText('Barbell bench press set 1 reps')).toHaveDisplayValue('8');
    expect(screen.getByRole('checkbox', { name: 'Barbell bench press set 1 done' })).toBeChecked();
  });

  test('a new set starts with the previous set’s values', async () => {
    const { db, session } = await sessionWith(BENCH);
    const [set] = await firstSet(db, session.id);
    await updateSet(db, set!.id, { weightG: 60_000, reps: 8 });
    await renderRouter(APP_DIR, { initialUrl: `/session/${session.id}` });
    await fireEvent.press(
      await screen.findByRole('button', { name: 'Add set to Barbell bench press' }),
    );
    expect(
      await screen.findByLabelText('Barbell bench press set 2 weight in kg'),
    ).toHaveDisplayValue('60');
    expect(screen.getByLabelText('Barbell bench press set 2 reps')).toHaveDisplayValue('8');
  });

  test('shows what was done last time', async () => {
    const db = await createTestDb();
    testGlobal.__fittrackTestDb = db;
    const first = await startSession(db, { activityTypeId: WEIGHTS, now: Date.now() - 86_400_000 });
    await addSessionExercise(db, first.id, BENCH);
    const [set] = (await getSessionDetail(db, first.id))!.exercises[0]!.sets;
    await updateSet(db, set!.id, { weightG: 60_000, reps: 8 });
    await setCompleted(db, set!.id, Date.now() - 86_000_000);
    await finishSession(db, first.id, Date.now() - 85_000_000);

    const second = await startSession(db, { activityTypeId: WEIGHTS, now: Date.now() });
    await addSessionExercise(db, second.id, BENCH);
    await renderRouter(APP_DIR, { initialUrl: `/session/${second.id}` });
    // In the PREVIOUS column of the set it belongs to (no separate "Last time" line).
    expect(
      await screen.findByRole('button', {
        name: 'Use last time for Barbell bench press set 1: 60 kg × 8',
      }),
    ).toBeOnTheScreen();
    expect(screen.queryByText(/^Last time:/)).not.toBeOnTheScreen();
  });

  test('assisted exercises ask for assistance, holds ask for seconds', async () => {
    const { session } = await sessionWith(ASSISTED, PLANK);
    await renderRouter(APP_DIR, { initialUrl: `/session/${session.id}` });
    expect(
      await screen.findByLabelText('Assisted pull-up set 1 assistance in kg'),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Plank set 1 hold in seconds')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Assisted pull-up set 1 weight in kg')).not.toBeOnTheScreen();
  });

  test('completing a set starts the rest timer, which can be skipped', async () => {
    const { session } = await sessionWith(BENCH);
    await renderRouter(APP_DIR, { initialUrl: `/session/${session.id}` });
    await fireEvent.press(
      await screen.findByRole('checkbox', { name: 'Barbell bench press set 1 done' }),
    );
    expect(await screen.findByText('Rest 1:30')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Add 30 seconds of rest' }));
    expect(await screen.findByText('Rest 2:00')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Skip rest' }));
    expect(screen.queryByText(/^Rest /)).not.toBeOnTheScreen();
  });

  test('shows weights in pounds when chosen, storing grams', async () => {
    const { db, session } = await sessionWith(BENCH);
    await setPreferences(db, { weightUnit: 'lb' }, 1);
    await renderRouter(APP_DIR, { initialUrl: `/session/${session.id}` });
    await fireEvent.changeText(
      await screen.findByLabelText('Barbell bench press set 1 weight in lb'),
      '135',
    );
    expect((await firstSet(db, session.id))[0]!.weightG).toBe(61_235);
  });

  test('removing a set asks first', async () => {
    const { db, session } = await sessionWith(BENCH);
    await renderRouter(APP_DIR, { initialUrl: `/session/${session.id}` });
    await fireEvent.press(
      await screen.findByRole('button', { name: 'Remove Barbell bench press set 1' }),
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Remove' }));
    expect(await firstSet(db, session.id)).toHaveLength(0);
  });
});

describe('review fixes', () => {
  test('weights keep two decimals in kg and lb', async () => {
    const { db, session } = await sessionWith(BENCH);
    await renderRouter(APP_DIR, { initialUrl: `/session/${session.id}` });
    await fireEvent.changeText(
      await screen.findByLabelText('Barbell bench press set 1 weight in kg'),
      '62.25',
    );
    await fireEvent(screen.getByLabelText('Barbell bench press set 1 weight in kg'), 'blur');
    expect((await firstSet(db, session.id))[0]!.weightG).toBe(62_250);
    await setPreferences(db, { weightUnit: 'lb' }, 2);
    await restart(`/session/${session.id}`);
    await fireEvent.changeText(
      await screen.findByLabelText('Barbell bench press set 1 weight in lb'),
      '137.25',
    );
    await restart(`/session/${session.id}`);
    expect(
      await screen.findByLabelText('Barbell bench press set 1 weight in lb'),
    ).toHaveDisplayValue('137.25');
  });

  test('the elapsed time is spoken with its value', async () => {
    const { session } = await sessionWith();
    await renderRouter(APP_DIR, { initialUrl: `/session/${session.id}` });
    expect(await screen.findByLabelText(/^Elapsed time \d+:\d\d$/)).toBeOnTheScreen();
  });

  test('the rest timer is announced once, not every second', async () => {
    const { AccessibilityInfo } = jest.requireActual(
      'react-native',
    ) as typeof import('react-native');
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    // React Native's test setup already mocks this; clear calls made by earlier tests.
    announce.mockClear();
    const { session } = await sessionWith(BENCH);
    await renderRouter(APP_DIR, { initialUrl: `/session/${session.id}` });
    const check = await screen.findByRole('checkbox', { name: 'Barbell bench press set 1 done' });
    await fireEvent.press(check);
    expect(await screen.findByText('Rest 1:30')).toBeOnTheScreen();
    expect(screen.getByTestId('rest-banner').props.accessibilityLiveRegion).toBeUndefined();
    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledWith('Rest started, 1:30');
    announce.mockRestore();
  });

  test('tapping Add twice in the picker adds the exercise once', async () => {
    const { db, session } = await sessionWith();
    await renderRouter(APP_DIR, { initialUrl: `/session/add-exercise?sessionId=${session.id}` });
    await fireEvent.changeText(await screen.findByLabelText('Search exercises'), 'barbell bench');
    await fireEvent.press(await screen.findByText('Barbell bench press'));
    const add = screen.getByRole('button', { name: 'Add 1 exercise' });
    await Promise.all([fireEvent.press(add), fireEvent.press(add)]);
    expect((await getSessionDetail(db, session.id))!.exercises).toHaveLength(1);
  });
});
