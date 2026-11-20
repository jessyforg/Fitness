import path from 'node:path';

import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { createTestDb } from '@/db/testing/createTestDb';
import type { NodeDb } from '@/db/testing/nodeDriver';
import { getSessionDetail } from '@/features/sessions/sessionDetailRepository';
import { getActiveSession } from '@/features/sessions/sessionRepository';

import { adoptProgram, getActiveProgram } from './programRepository';
import { getRoutine, listRoutines } from './routineRepository';
import { listScheduled } from './scheduleRepository';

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

describe('programs', () => {
  test('browse, filter, open and start a program', async () => {
    const db = await shared();
    await renderRouter(APP_DIR, { initialUrl: '/plans' });
    expect(await screen.findByText('Beginner Full Body')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Level: Intermediate' }));
    expect(await screen.findByText('Upper/Lower')).toBeOnTheScreen();
    expect(screen.queryByText('Beginner Full Body')).not.toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Level: Intermediate' }));

    await fireEvent.press(await screen.findByText('Beginner Full Body'));
    expect(await screen.findByText('Goblet squat')).toBeOnTheScreen();
    expect(screen.getAllByText('3 × 8–12').length).toBeGreaterThan(0);
    await fireEvent.press(screen.getByRole('button', { name: 'Start this program' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Start: Next Monday' }));
    expect(await screen.findByText('Active program')).toBeOnTheScreen();
    expect((await getActiveProgram(db))?.name).toBe('Beginner Full Body');
  });

  test('starting another program asks before replacing the current one', async () => {
    const db = await shared();
    await adoptProgram(db, 'builtin:program:beginner-full-body', '2026-11-30', Date.now());
    await renderRouter(APP_DIR, { initialUrl: '/program/builtin:program:5k-preparation' });
    await fireEvent.press(await screen.findByRole('button', { name: 'Start this program' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Start: Today' }));
    expect(await screen.findByText('Replace your current program?')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Replace' }));
    expect(await screen.findByText('Active program')).toBeOnTheScreen();
    expect((await getActiveProgram(db))?.name).toBe('5K Preparation');
  });
});

describe('my routines', () => {
  test('create a routine, add an exercise, set targets, then start it', async () => {
    const db = await shared();
    await renderRouter(APP_DIR, { initialUrl: '/plans' });
    await fireEvent.press(await screen.findByRole('button', { name: 'My routines' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'New routine' }));
    await fireEvent.changeText(await screen.findByLabelText('Name'), 'Push day');
    await fireEvent.press(screen.getByRole('button', { name: 'Activity: Weight training' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Create routine' }));

    await fireEvent.press(await screen.findByRole('button', { name: 'Add exercise' }));
    await fireEvent.changeText(await screen.findByLabelText('Search exercises'), 'barbell bench');
    await fireEvent.press(await screen.findByText('Barbell bench press'));
    await fireEvent.press(screen.getByRole('button', { name: 'Add 1 exercise' }));
    const sets = await screen.findByLabelText('Barbell bench press sets');
    await fireEvent(sets, 'focus');
    await fireEvent.changeText(sets, '4');
    await fireEvent(sets, 'blur'); // targets save when you leave the field

    const [summary] = await listRoutines(db);
    expect((await getRoutine(db, summary!.id))?.items[0]).toMatchObject({
      exerciseName: 'Barbell bench press',
      targetSets: 4,
      targetRepsMin: 8,
      targetRepsMax: 12,
    });

    await renderRouter(APP_DIR, { initialUrl: `/routine/${summary!.id}` });
    await fireEvent.press(await screen.findByRole('button', { name: 'Start now' }));
    expect(await screen.findByRole('header', { name: 'Push day' })).toBeOnTheScreen();
    const active = await getActiveSession(db);
    const detail = await getSessionDetail(db, active!.id);
    expect(detail?.exercises[0]?.sets).toHaveLength(4);
  });

  test('a routine can be scheduled for tomorrow', async () => {
    const db = await shared();
    await renderRouter(APP_DIR, { initialUrl: '/routine/builtin:routine:mobility-flow' });
    await fireEvent.press(await screen.findByRole('button', { name: 'Schedule: Tomorrow' }));
    expect(await screen.findByText(/Planned for/)).toBeOnTheScreen();
    const planned = await listScheduled(db, '2000-01-01', '2100-01-01');
    expect(planned).toHaveLength(1);
  });

  test('a built-in routine offers duplicate instead of edit', async () => {
    await shared();
    await renderRouter(APP_DIR, { initialUrl: '/routine/builtin:routine:mobility-flow' });
    expect(await screen.findByRole('button', { name: 'Duplicate' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeOnTheScreen();
  });
});

describe('exercise library', () => {
  test('is the first thing on the Plans tab and opens the library', async () => {
    await shared();
    await renderRouter(APP_DIR, { initialUrl: '/plans' });
    const buttons = await screen.findAllByRole('button');
    expect(buttons[0]).toHaveTextContent(/Exercise library/);
    await fireEvent.press(screen.getByRole('button', { name: /Exercise library/ }));
    expect(await screen.findByLabelText('Search exercises')).toBeOnTheScreen();
  });
});
