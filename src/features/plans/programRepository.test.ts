import { createTestDb } from '@/db/testing/createTestDb';
import { discardSession, finishSession } from '@/features/sessions';
import { getSessionDetail } from '@/features/sessions/sessionDetailRepository';

import {
  ActiveProgramError,
  adoptProgram,
  getActiveProgram,
  getProgram,
  listPrograms,
  stopProgram,
} from './programRepository';
import { getRoutine, updateRoutineItem } from './routineRepository';
import {
  listScheduled,
  removeScheduled,
  scheduleRoutine,
  startScheduled,
} from './scheduleRepository';

const FULL_BODY = 'builtin:program:beginner-full-body';
const FIVE_K = 'builtin:program:5k-preparation';
const T0 = Date.UTC(2026, 10, 18, 7, 0);

describe('programs', () => {
  test('lists the built-in programs and filters them', async () => {
    const db = await createTestDb();
    expect(await listPrograms(db, {})).toHaveLength(10);
    const beginnerNoEquipment = await listPrograms(db, { level: 'beginner', equipment: 'none' });
    expect(beginnerNoEquipment.map((p) => p.name)).toEqual([
      'Beginner Running',
      '5K Preparation',
      'Bodyweight Training',
      'Mobility and Flexibility',
    ]);
    expect((await listPrograms(db, { daysPerWeek: 4 })).map((p) => p.name)).toEqual([
      'Upper/Lower',
      'Hypertrophy Training',
    ]);
  });

  test('a program shows its routines and weekly days', async () => {
    const db = await createTestDb();
    const program = await getProgram(db, FULL_BODY);
    expect(program).toMatchObject({ name: 'Beginner Full Body', daysPerWeek: 3, durationWeeks: 8 });
    expect(program?.days.map((d) => [d.weekNo, d.dayNo, d.routineName])).toEqual([
      [1, 1, 'Full Body A'],
      [1, 3, 'Full Body B'],
      [1, 5, 'Full Body A'],
    ]);
  });
});

describe('adopting a program', () => {
  test('copies it, makes it active and schedules every week', async () => {
    const db = await createTestDb();
    const copyId = await adoptProgram(db, FULL_BODY, '2026-11-30', T0); // a Monday
    const active = await getActiveProgram(db);
    expect(active).toMatchObject({
      id: copyId,
      name: 'Beginner Full Body',
      startDate: '2026-11-30',
    });

    const planned = await listScheduled(db, '2026-11-30', '2027-02-01');
    expect(planned).toHaveLength(24); // 3 a week for 8 weeks
    expect(planned.slice(0, 4).map((p) => [p.localDate, p.routineName])).toEqual([
      ['2026-11-30', 'Full Body A'],
      ['2026-12-02', 'Full Body B'],
      ['2026-12-04', 'Full Body A'],
      ['2026-12-07', 'Full Body A'],
    ]);
    expect(planned.at(-1)?.localDate).toBe('2027-01-22');
  });

  test('programs with different weeks use each week’s days', async () => {
    const db = await createTestDb();
    await adoptProgram(db, FIVE_K, '2026-11-30', T0);
    const planned = await listScheduled(db, '2026-11-30', '2027-02-01');
    expect(planned).toHaveLength(24);
    expect(
      planned.filter((p) => p.routineName.startsWith('Distance run')).map((p) => p.routineName),
    ).toEqual([
      'Distance run, week 1 (2 km)',
      'Distance run, week 2 (2.5 km)',
      'Distance run, week 3 (3 km)',
      'Distance run, week 4 (3.5 km)',
      'Distance run, week 5 (4 km)',
      'Distance run, week 6 (4 km)',
      'Distance run, week 7 (4.5 km)',
      'Distance run, week 8 (5 km)',
    ]);
  });

  test('editing the copy never changes the built-in program', async () => {
    const db = await createTestDb();
    const copyId = await adoptProgram(db, FULL_BODY, '2026-11-30', T0);
    const copy = await getProgram(db, copyId);
    const routine = await getRoutine(db, copy!.routines[0]!.id);
    await updateRoutineItem(db, routine!.items[0]!.id, { targetSets: 5 });
    const builtin = await getRoutine(db, 'builtin:routine:beginner-full-body-a');
    expect(builtin?.items[0]?.targetSets).toBe(3);
  });

  test('only one program can be active; stopping keeps the past and removes future plans', async () => {
    const db = await createTestDb();
    await adoptProgram(db, FULL_BODY, '2026-11-30', T0);
    await expect(adoptProgram(db, FIVE_K, '2026-11-30', T0)).rejects.toBeInstanceOf(
      ActiveProgramError,
    );
    expect(await db.get('SELECT COUNT(*) AS n FROM programs WHERE is_builtin = 0')).toEqual({
      n: 1,
    });

    await stopProgram(db, '2026-12-03', T0);
    expect(await getActiveProgram(db)).toBeNull();
    const left = await listScheduled(db, '2026-11-01', '2027-03-01');
    expect(left.map((p) => p.localDate)).toEqual(['2026-11-30', '2026-12-02']);
    await adoptProgram(db, FIVE_K, '2026-12-07', T0);
    expect((await getActiveProgram(db))?.name).toBe('5K Preparation');
  });
});

describe('scheduling', () => {
  test('a routine can be scheduled, listed by date and removed', async () => {
    const db = await createTestDb();
    const id = await scheduleRoutine(db, 'builtin:routine:mobility-flow', '2026-11-20');
    expect(await listScheduled(db, '2026-11-20', '2026-11-20')).toEqual([
      expect.objectContaining({
        id,
        localDate: '2026-11-20',
        routineName: 'Mobility flow',
        status: 'planned',
      }),
    ]);
    await removeScheduled(db, id);
    expect(await listScheduled(db, '2026-11-20', '2026-11-20')).toEqual([]);
  });

  test('rejects an impossible date', async () => {
    const db = await createTestDb();
    await expect(
      scheduleRoutine(db, 'builtin:routine:mobility-flow', '2026-02-30'),
    ).rejects.toThrow();
  });

  test('finishing a planned session marks it completed; discarding leaves it planned', async () => {
    const db = await createTestDb();
    const a = await scheduleRoutine(db, 'builtin:routine:mobility-flow', '2026-11-18');
    const b = await scheduleRoutine(db, 'builtin:routine:mobility-flow', '2026-11-19');

    const first = await startScheduled(db, a, T0);
    await finishSession(db, first.id, T0 + 600_000);
    const second = await startScheduled(db, b, T0 + 700_000);
    await discardSession(db, second.id, T0 + 800_000);

    const list = await listScheduled(db, '2026-11-18', '2026-11-19');
    expect(list.map((p) => [p.localDate, p.status, p.sessionId])).toEqual([
      ['2026-11-18', 'completed', first.id],
      ['2026-11-19', 'planned', null],
    ]);
  });

  test('starting from a routine copies its targets and prepares the sets', async () => {
    const db = await createTestDb();
    const id = await scheduleRoutine(db, 'builtin:routine:beginner-full-body-a', '2026-11-18');
    const session = await startScheduled(db, id, T0);
    const detail = await getSessionDetail(db, session.id);
    expect(detail?.title).toBe('Full Body A');
    expect(
      detail?.exercises.map((e) => [
        e.name,
        e.targetSets,
        e.targetRepsMin,
        e.targetRepsMax,
        e.sets.length,
      ]),
    ).toEqual([
      ['Goblet squat', 3, 8, 12, 3],
      ['Dumbbell bench press', 3, 8, 12, 3],
      ['One-arm dumbbell row', 3, 8, 12, 3],
      ['Plank', 3, null, null, 3],
    ]);
    expect(detail?.exercises[3]?.sets[0]?.holdS).toBe(30);
  });
});
