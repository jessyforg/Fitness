import path from 'node:path';

import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { createTestDb } from '@/db/testing/createTestDb';
import type { NodeDb } from '@/db/testing/nodeDriver';

import {
  addSessionExercise,
  getSessionDetail,
  setCompleted,
  updateSet,
} from './sessionDetailRepository';
import { getSession, startSession } from './sessionRepository';

const APP_DIR = path.resolve(__dirname, '../../../app');

type TestGlobal = { __fittrackTestDb?: NodeDb };
const testGlobal = globalThis as TestGlobal;
afterEach(() => {
  delete testGlobal.__fittrackTestDb;
});

async function start(activityTypeId: string) {
  const db = await createTestDb();
  testGlobal.__fittrackTestDb = db;
  const session = await startSession(db, { activityTypeId, now: Date.now() });
  return { db, session };
}

async function finishFromScreen() {
  await fireEvent.press(await screen.findByRole('button', { name: 'Finish' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Finish session' }));
}

describe('cardio tracker', () => {
  test('distance and a manual duration give pace and speed, saved as typed', async () => {
    const { db, session } = await start('builtin:activity:running');
    await renderRouter(APP_DIR, { initialUrl: `/session/${session.id}` });
    await fireEvent.changeText(await screen.findByLabelText('Distance in km'), '5');
    await fireEvent.changeText(screen.getByLabelText('Duration in minutes'), '25');
    expect(await screen.findByText('Pace 5:00 /km')).toBeOnTheScreen();
    expect(screen.getByText('Speed 12.0 km/h')).toBeOnTheScreen();
    const detail = await getSessionDetail(db, session.id);
    expect(detail?.cardio?.distanceM).toBe(5000);
    expect(detail?.durationS).toBe(1500);
  });

  test('environment and heart rate are saved', async () => {
    const { db, session } = await start('builtin:activity:indoor-cycling');
    await renderRouter(APP_DIR, { initialUrl: `/session/${session.id}` });
    await fireEvent.press(await screen.findByRole('button', { name: 'Where: Indoor' }));
    await fireEvent.changeText(screen.getByLabelText('Average heart rate in bpm'), '15');
    await fireEvent(screen.getByLabelText('Average heart rate in bpm'), 'blur');
    expect(screen.getByText('Heart rate must be 20–250 bpm')).toBeOnTheScreen();
    expect((await getSessionDetail(db, session.id))?.cardio?.avgHrBpm ?? null).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Average heart rate in bpm'), '142');
    await fireEvent.changeText(screen.getByLabelText('Resistance level'), '8');
    const cardio = (await getSessionDetail(db, session.id))?.cardio;
    expect(cardio).toMatchObject({ environment: 'indoor', avgHrBpm: 142, resistanceLevel: 8 });
  });
});

describe('finishing', () => {
  test('a cardio session finishes into a summary with the manual duration', async () => {
    const { db, session } = await start('builtin:activity:running');
    await renderRouter(APP_DIR, { initialUrl: `/session/${session.id}` });
    await fireEvent.changeText(await screen.findByLabelText('Distance in km'), '5');
    await fireEvent.changeText(screen.getByLabelText('Duration in minutes'), '25');
    await finishFromScreen();

    expect(await screen.findByText('Saved to your history')).toBeOnTheScreen();
    // Each value appears in the summary and again as this first run's records.
    expect(screen.getAllByText('25:00')).toHaveLength(2);
    expect(screen.getAllByText('5 km')).toHaveLength(2);
    expect(screen.getAllByText('5:00 /km')).toHaveLength(2);
    expect(screen.getByText('New records')).toBeOnTheScreen();
    expect(screen.getByText('Running · Fastest pace')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Finish' })).not.toBeOnTheScreen();
    expect(await getSession(db, session.id)).toMatchObject({
      status: 'completed',
      durationS: 1500,
    });
  });

  test('a strength summary lists completed sets and volume', async () => {
    const { db, session } = await start('builtin:activity:weight-training');
    await addSessionExercise(db, session.id, 'builtin:exercise:barbell-bench-press');
    const [set] = (await getSessionDetail(db, session.id))!.exercises[0]!.sets;
    await updateSet(db, set!.id, { weightG: 60_000, reps: 8 });
    await setCompleted(db, set!.id, Date.now());
    await renderRouter(APP_DIR, { initialUrl: `/session/${session.id}` });
    await finishFromScreen();
    expect(await screen.findByText('Saved to your history')).toBeOnTheScreen();
    expect(screen.getByText('Barbell bench press')).toBeOnTheScreen();
    expect(screen.getByText('60 kg × 8')).toBeOnTheScreen();
    expect(screen.getAllByText('480 kg')).toHaveLength(2); // volume, and best set volume record
    expect(await screen.findByText('Barbell bench press · Heaviest weight')).toBeOnTheScreen();
  });

  test('discarding asks first, returns to Track and clears the session bar', async () => {
    const { db, session } = await start('builtin:activity:running');
    await renderRouter(APP_DIR, { initialUrl: `/session/${session.id}` });
    await fireEvent.press(await screen.findByRole('button', { name: 'Discard' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Discard session' }));
    expect(await screen.findByText('Choose an activity to start.')).toBeOnTheScreen();
    expect(
      screen.queryByRole('button', { name: /Open session in progress/ }),
    ).not.toBeOnTheScreen();
    expect((await getSession(db, session.id))?.status).toBe('discarded');
  });
});

describe('simple tracker', () => {
  test('yoga records intensity and notes', async () => {
    const { db, session } = await start('builtin:activity:yoga');
    await renderRouter(APP_DIR, { initialUrl: `/session/${session.id}` });
    await fireEvent.press(await screen.findByRole('button', { name: 'Intensity 7 of 10' }));
    await fireEvent.changeText(screen.getByLabelText('Notes'), 'Felt good');
    // Notes save after a short pause in typing, not on every character.
    expect((await getSessionDetail(db, session.id))?.notes).toBeNull();
    await act(async () => {
      jest.advanceTimersByTime(600);
    });
    expect(await getSessionDetail(db, session.id)).toMatchObject({
      intensity: 7,
      notes: 'Felt good',
    });
  });
});

test('notes are saved when leaving the field even before the pause', async () => {
  const { db, session } = await start('builtin:activity:yoga');
  await renderRouter(APP_DIR, { initialUrl: `/session/${session.id}` });
  await fireEvent.changeText(await screen.findByLabelText('Notes'), 'Quick note');
  await fireEvent(screen.getByLabelText('Notes'), 'blur');
  expect((await getSessionDetail(db, session.id))?.notes).toBe('Quick note');
});
