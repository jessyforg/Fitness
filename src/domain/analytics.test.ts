import {
  bestDayStreak,
  trainingWeek,
  categorySplit,
  completionRate,
  dayStreak,
  periodRange,
  summarize,
  weeklyCounts,
  weekStart,
  weekStreak,
  type SessionFact,
} from './analytics';

const fact = (localDate: string, o: Partial<SessionFact> = {}): SessionFact => ({
  localDate,
  durationS: 1800,
  activityTypeId: 'run',
  categoryId: 'cardio',
  categoryName: 'Running',
  distanceM: null,
  ...o,
});

describe('weekStart and periodRange', () => {
  test.each([
    ['2026-11-20', 1, '2026-11-16'], // Friday, weeks start Monday
    ['2026-11-16', 1, '2026-11-16'],
    ['2026-11-15', 1, '2026-11-09'], // Sunday belongs to the week before
    ['2026-11-15', 0, '2026-11-15'], // weeks start Sunday
    ['2027-01-02', 1, '2026-12-28'], // across the year boundary
  ])('%p (week starts %p) → %p', (date, startsOn, expected) => {
    expect(weekStart(date, startsOn)).toBe(expected);
  });

  test('weeks, months and years, with offsets', () => {
    expect(periodRange('week', '2026-11-20', 1)).toEqual({
      start: '2026-11-16',
      end: '2026-11-23',
    });
    expect(periodRange('week', '2026-11-20', 1, -1)).toEqual({
      start: '2026-11-09',
      end: '2026-11-16',
    });
    expect(periodRange('month', '2026-01-10', 1, -1)).toEqual({
      start: '2025-12-01',
      end: '2026-01-01',
    });
    expect(periodRange('year', '2026-06-01', 1)).toEqual({
      start: '2026-01-01',
      end: '2027-01-01',
    });
  });
});

describe('summaries', () => {
  const facts = [
    fact('2026-11-16', { durationS: 1200, distanceM: 3000 }),
    fact('2026-11-16', { durationS: null }),
    fact('2026-11-18', { durationS: 600, categoryId: 'str', categoryName: 'Strength' }),
    fact('2026-11-23', { durationS: 999 }), // next week
  ];

  test('counts sessions, adds recorded durations and distance, and active days', () => {
    expect(summarize(facts, { start: '2026-11-16', end: '2026-11-23' })).toEqual({
      sessions: 3,
      activeS: 1800,
      distanceM: 3000,
      activeDays: 2,
    });
    expect(summarize([], { start: '2026-11-16', end: '2026-11-23' })).toEqual({
      sessions: 0,
      activeS: 0,
      distanceM: 0,
      activeDays: 0,
    });
  });

  test('weekly counts include empty weeks as zero, oldest first', () => {
    expect(weeklyCounts(facts, '2026-11-24', 1, 3)).toEqual([
      { weekStart: '2026-11-09', sessions: 0, activeS: 0 },
      { weekStart: '2026-11-16', sessions: 3, activeS: 1800 },
      { weekStart: '2026-11-23', sessions: 1, activeS: 999 },
    ]);
  });

  test('category split: most sessions first', () => {
    expect(categorySplit(facts).map((c) => [c.name, c.sessions, c.activeS])).toEqual([
      ['Running', 3, 2199],
      ['Strength', 1, 600],
    ]);
  });
});

describe('streaks', () => {
  test('a day streak survives a today without a session yet', () => {
    const dates = ['2026-11-17', '2026-11-18', '2026-11-19', '2026-11-19'];
    expect(dayStreak(dates, '2026-11-19')).toBe(3);
    expect(dayStreak(dates, '2026-11-20')).toBe(3);
    expect(dayStreak(dates, '2026-11-21')).toBe(0);
    expect(dayStreak([], '2026-11-21')).toBe(0);
  });

  test('day streaks run across month and year boundaries', () => {
    expect(dayStreak(['2026-12-30', '2026-12-31', '2027-01-01'], '2027-01-01')).toBe(3);
    expect(bestDayStreak(['2026-02-27', '2026-02-28', '2026-03-01', '2026-03-05'])).toBe(3);
    expect(bestDayStreak([])).toBe(0);
  });

  test('a week streak counts the current week only once it is met', () => {
    // Weeks (Mon): 2 Nov ×2, 9 Nov ×2, 16 Nov ×1 (current, target 2)
    const dates = ['2026-11-02', '2026-11-04', '2026-11-10', '2026-11-12', '2026-11-17'];
    expect(weekStreak(dates, '2026-11-18', 1, 2)).toBe(2);
    expect(weekStreak([...dates, '2026-11-18'], '2026-11-18', 1, 2)).toBe(3);
    expect(weekStreak(dates, '2026-11-25', 1, 2)).toBe(0); // last week missed
    expect(weekStreak(dates, '2026-11-18', 1, 1)).toBe(3);
  });
});

describe('completionRate', () => {
  test('past scheduled days only; skipped and missed are not completed', () => {
    const rate = completionRate(
      [
        { localDate: '2026-11-17', status: 'completed' },
        { localDate: '2026-11-18', status: 'skipped' },
        { localDate: '2026-11-19', status: 'planned' },
        { localDate: '2026-11-20', status: 'planned' }, // today: not counted yet
      ],
      '2026-11-20',
    );
    expect(rate).toEqual({ completed: 1, total: 3, rate: 1 / 3 });
    expect(completionRate([], '2026-11-20').rate).toBeNull();
  });
});

describe('trainingWeek', () => {
  const fact = (localDate: string) => ({
    localDate,
    durationS: 600,
    activityTypeId: 't',
    categoryId: 'c',
    categoryName: 'Strength',
    distanceM: null,
  });

  test('lists the week from its first day with session counts', () => {
    // 2026-11-25 is a Wednesday; the week starts on Monday 23 November.
    const week = trainingWeek(
      [fact('2026-11-23'), fact('2026-11-23'), fact('2026-11-25'), fact('2026-11-16')],
      '2026-11-25',
      1,
    );
    expect(week.map((d) => d.date)).toEqual([
      '2026-11-23',
      '2026-11-24',
      '2026-11-25',
      '2026-11-26',
      '2026-11-27',
      '2026-11-28',
      '2026-11-29',
    ]);
    expect(week.map((d) => d.sessions)).toEqual([2, 0, 1, 0, 0, 0, 0]);
    expect(week[2]).toMatchObject({ isToday: true, isFuture: false });
    expect(week[3]).toMatchObject({ isToday: false, isFuture: true });
  });

  test('follows a Sunday week start', () => {
    expect(trainingWeek([], '2026-11-25', 0)[0]?.date).toBe('2026-11-22');
  });
});
