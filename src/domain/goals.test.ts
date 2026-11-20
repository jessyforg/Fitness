import type { SessionFact } from './analytics';
import { goalProgress, type Goal } from './goals';

const goal = (o: Partial<Goal>): Goal => ({
  id: 'g',
  kind: 'weekly_sessions',
  targetValue: 3,
  activityTypeId: null,
  categoryId: null,
  exerciseId: null,
  startDate: '2026-11-01',
  dueDate: null,
  status: 'active',
  ...o,
});

const fact = (localDate: string, o: Partial<SessionFact> = {}): SessionFact => ({
  localDate,
  durationS: 1800,
  activityTypeId: 'run',
  categoryId: 'cardio',
  categoryName: 'Running',
  distanceM: null,
  ...o,
});

const base = { today: '2026-11-20', weekStartsOn: 1 }; // week of Mon 16 Nov

describe('goalProgress', () => {
  test('sessions this week, within the goal scope', () => {
    const facts = [
      fact('2026-11-15'), // last week
      fact('2026-11-16'),
      fact('2026-11-18', { activityTypeId: 'bench', categoryId: 'str' }),
    ];
    expect(goalProgress(goal({}), { ...base, facts })).toMatchObject({
      current: 2,
      fraction: 2 / 3,
      achieved: false,
    });
    expect(
      goalProgress(goal({ categoryId: 'cardio', targetValue: 1 }), { ...base, facts }),
    ).toMatchObject({
      current: 1,
      achieved: true,
      fraction: 1,
    });
  });

  test('active minutes this week add recorded durations (seconds)', () => {
    const facts = [
      fact('2026-11-16', { durationS: 3000 }),
      fact('2026-11-17', { durationS: null }),
    ];
    expect(
      goalProgress(goal({ kind: 'weekly_minutes', targetValue: 9000 }), { ...base, facts }),
    ).toMatchObject({ current: 3000, fraction: 1 / 3 });
  });

  test('sessions this month', () => {
    const facts = [fact('2026-10-31'), fact('2026-11-01'), fact('2026-11-19')];
    expect(
      goalProgress(goal({ kind: 'monthly_sessions', targetValue: 12 }), { ...base, facts }),
    ).toMatchObject({ current: 2 });
  });

  test('a single distance counts only sessions since the start date', () => {
    const facts = [
      fact('2026-10-20', { distanceM: 6000 }),
      fact('2026-11-05', { distanceM: 4200 }),
      fact('2026-11-12', { distanceM: 3000 }),
    ];
    const g = goal({ kind: 'single_distance', targetValue: 5000, activityTypeId: 'run' });
    expect(goalProgress(g, { ...base, facts })).toMatchObject({ current: 4200, achieved: false });
    expect(goalProgress(g, { ...base, facts: [] })).toMatchObject({ current: null, fraction: 0 });
  });

  test('a lifting goal uses the heaviest counted lift since the start', () => {
    const g = goal({ kind: 'exercise_record', targetValue: 100_000, exerciseId: 'bench' });
    expect(goalProgress(g, { ...base, facts: [], heaviestLiftG: 100_000 }).achieved).toBe(true);
    expect(goalProgress(g, { ...base, facts: [], heaviestLiftG: null }).current).toBeNull();
  });

  test('body weight: direction comes from the starting weight', () => {
    const bodyWeights = [
      { localDate: '2026-10-25', valueG: 82_000 },
      { localDate: '2026-11-10', valueG: 80_000 },
    ];
    const lose = goal({ kind: 'body_weight', targetValue: 78_000 });
    expect(goalProgress(lose, { ...base, facts: [], bodyWeights })).toMatchObject({
      baseline: 82_000,
      current: 80_000,
      fraction: 0.5,
      achieved: false,
    });
    const gain = goal({ kind: 'body_weight', targetValue: 84_000 });
    expect(goalProgress(gain, { ...base, facts: [], bodyWeights })).toMatchObject({
      fraction: 0,
      achieved: false,
    });
    expect(goalProgress(lose, { ...base, facts: [], bodyWeights: [] })).toMatchObject({
      current: null,
      achieved: false,
    });
  });

  test('week streak goal and overdue', () => {
    const facts = [fact('2026-11-03'), fact('2026-11-10'), fact('2026-11-17')];
    const g = goal({ kind: 'week_streak', targetValue: 4, dueDate: '2026-11-19' });
    expect(goalProgress(g, { ...base, facts, weeklyTarget: 1 })).toMatchObject({
      current: 3,
      achieved: false,
      overdue: true,
    });
  });
});
