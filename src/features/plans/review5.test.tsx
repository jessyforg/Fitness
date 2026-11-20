import path from 'node:path';

import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { createTestDb } from '@/db/testing/createTestDb';
import type { NodeDb } from '@/db/testing/nodeDriver';
import { addDays, toLocalDate } from '@/domain/dates';
import { getSessionDetail } from '@/features/sessions/sessionDetailRepository';

import {
  AlreadyFollowingError,
  adoptProgram,
  getActiveProgram,
  getProgram,
  stopProgram,
} from './programRepository';
import { addRoutineItem, createRoutine, getRoutine, listRoutines } from './routineRepository';
import { listScheduled, scheduleRoutine, startFromRoutine } from './scheduleRepository';

const APP_DIR = path.resolve(__dirname, '../../../app');
type TestGlobal = { __fittrackTestDb?: NodeDb };
const testGlobal = globalThis as TestGlobal;
afterEach(() => {
  delete testGlobal.__fittrackTestDb;
});
const T0 = Date.UTC(2026, 10, 20, 8, 0);

async function shared() {
  const db = await createTestDb();
  testGlobal.__fittrackTestDb = db;
  return db;
}

describe('cardio targets reach the session', () => {
  test('a run-walk routine shows its target duration in the tracker', async () => {
    const db = await shared();
    const session = await startFromRoutine(db, 'builtin:routine:beginner-run-walk', {
      now: Date.now(),
    });
    expect((await getSessionDetail(db, session.id))?.cardio).toMatchObject({
      targetDurationS: 1500,
      targetDistanceM: null,
    });
    await renderRouter(APP_DIR, { initialUrl: `/session/${session.id}` });
    expect(await screen.findByText('Target: 25 min')).toBeOnTheScreen();
  });

  test('a long run shows its target distance', async () => {
    const db = await shared();
    const session = await startFromRoutine(db, 'builtin:routine:5k-long-week-3', {
      now: Date.now(),
    });
    await renderRouter(APP_DIR, { initialUrl: `/session/${session.id}` });
    expect(await screen.findByText('Target: 3 km')).toBeOnTheScreen();
  });
});

describe('the routine editor saves what it shows', () => {
  test('raising "reps from" above "reps to" keeps the pair consistent', async () => {
    const db = await shared();
    const created = await createRoutine(
      db,
      { name: 'Legs', activityTypeId: 'builtin:activity:weight-training' },
      T0,
    );
    if (!created.ok) throw new Error('setup');
    await addRoutineItem(db, created.id, {
      exerciseId: 'builtin:exercise:goblet-squat',
      targetSets: 3,
      targetRepsMin: 8,
      targetRepsMax: 12,
    });
    await renderRouter(APP_DIR, { initialUrl: `/routine/edit?id=${created.id}` });
    const from = await screen.findByLabelText('Goblet squat reps from');
    await fireEvent(from, 'focus');
    await fireEvent.changeText(from, '1');
    await fireEvent.changeText(from, '15');
    await fireEvent(from, 'blur');
    const to = screen.getByLabelText('Goblet squat reps to');
    await fireEvent(to, 'focus');
    await fireEvent.changeText(to, '2');
    await fireEvent.changeText(to, '20');
    await fireEvent(to, 'blur');
    expect((await getRoutine(db, created.id))?.items[0]).toMatchObject({
      targetRepsMin: 15,
      targetRepsMax: 20,
    });
    expect(screen.getByLabelText('Goblet squat reps from')).toHaveDisplayValue('15');
  });
});

describe('programs', () => {
  test('stopping a program removes its routines from My routines', async () => {
    const db = await createTestDb();
    await adoptProgram(db, 'builtin:program:beginner-full-body', '2026-11-30', T0);
    expect(await listRoutines(db)).toHaveLength(2);
    await stopProgram(db, '2026-11-30', T0);
    expect(await listRoutines(db)).toEqual([]);
  });

  test('replacing a program happens in one step and leaves no duplicates', async () => {
    const db = await createTestDb();
    await adoptProgram(db, 'builtin:program:beginner-full-body', '2026-11-30', T0);
    await adoptProgram(db, 'builtin:program:push-pull-legs', '2026-11-30', T0, {
      replaceActive: true,
    });
    expect((await getActiveProgram(db))?.name).toBe('Push/Pull/Legs');
    expect((await listRoutines(db)).map((r) => r.name).sort()).toEqual(['Legs', 'Pull', 'Push']);
  });

  test('adopting the program you already follow says so', async () => {
    const db = await createTestDb();
    await adoptProgram(db, 'builtin:program:beginner-full-body', '2026-11-30', T0);
    await expect(
      adoptProgram(db, 'builtin:program:beginner-full-body', '2026-11-30', T0),
    ).rejects.toBeInstanceOf(AlreadyFollowingError);
  });

  test('a finished program does not block starting another', async () => {
    const db = await createTestDb();
    await adoptProgram(db, 'builtin:program:mobility-flexibility', '2026-01-05', T0); // ended in Feb
    await adoptProgram(db, 'builtin:program:beginner-full-body', '2026-11-30', T0);
    expect((await getActiveProgram(db))?.name).toBe('Beginner Full Body');
  });

  test('migration 007 softens the 5K start and relabels Strength Development', async () => {
    const db = await createTestDb();
    const fiveK = await getProgram(db, 'builtin:program:5k-preparation');
    expect(fiveK?.routines.map((r) => r.name).slice(0, 3)).toEqual([
      'Easy run (15 min)',
      'Easy run (20 min)',
      'Distance run, week 1 (2 km)',
    ]);
    expect((await getProgram(db, 'builtin:program:strength-development'))?.level).toBe('beginner');
  });
});

describe('planned days', () => {
  test('planning the same routine twice on one day is refused', async () => {
    const db = await createTestDb();
    await scheduleRoutine(db, 'builtin:routine:mobility-flow', '2026-11-21');
    await expect(
      scheduleRoutine(db, 'builtin:routine:mobility-flow', '2026-11-21'),
    ).rejects.toThrow('Already planned for that day');
  });

  test('the routine page lists upcoming planned days and can remove one', async () => {
    const db = await shared();
    const tomorrow = addDays(toLocalDate(Date.now()), 1);
    await scheduleRoutine(db, 'builtin:routine:mobility-flow', tomorrow);
    await renderRouter(APP_DIR, { initialUrl: '/routine/builtin:routine:mobility-flow' });
    await fireEvent.press(await screen.findByRole('button', { name: 'Remove plan for Tomorrow' }));
    expect(await listScheduled(db, tomorrow, tomorrow)).toEqual([]);
  });
});
