import {
  formatLongDay,
  addDays,
  isLocalDate,
  formatDay,
  monthGrid,
  monthRange,
  nextMonday,
  shiftMonth,
  toLocalDate,
  weekday,
} from './dates';

describe('toLocalDate', () => {
  test('east of UTC rolls into the next day', () => {
    // 20:00 UTC on 1 Jan is 04:00 on 2 Jan in UTC+8 (JS offset -480).
    expect(toLocalDate(Date.UTC(2026, 0, 1, 20, 0), -480)).toBe('2026-01-02');
  });

  test('west of UTC rolls back to the previous day and year', () => {
    // 02:00 UTC on 1 Jan is 21:00 on 31 Dec in UTC-5 (JS offset 300).
    expect(toLocalDate(Date.UTC(2026, 0, 1, 2, 0), 300)).toBe('2025-12-31');
  });

  test('UTC offset 0', () => {
    expect(toLocalDate(Date.UTC(2026, 10, 17, 23, 59), 0)).toBe('2026-11-17');
  });

  test('defaults to the device offset for that instant', () => {
    const instant = Date.UTC(2026, 5, 15, 12, 0);
    expect(toLocalDate(instant)).toBe(toLocalDate(instant, new Date(instant).getTimezoneOffset()));
  });
});

describe('isLocalDate', () => {
  test.each(['2026-11-17', '2028-02-29', '2000-02-29'])('accepts %s', (s) => {
    expect(isLocalDate(s)).toBe(true);
  });

  test.each(['2026-02-29', '1900-02-29', '2026-1-1', '2026-13-01', '2026-04-31', '', 'today'])(
    'rejects %p',
    (s) => {
      expect(isLocalDate(s)).toBe(false);
    },
  );
});

describe('addDays', () => {
  test.each([
    ['2026-01-31', 1, '2026-02-01'],
    ['2026-02-28', 1, '2026-03-01'],
    ['2028-02-28', 1, '2028-02-29'],
    ['2026-12-31', 1, '2027-01-01'],
    ['2026-03-01', -1, '2026-02-28'],
    ['2026-11-18', 0, '2026-11-18'],
    ['2026-11-18', 49, '2027-01-06'],
  ])('%s + %p days is %s', (date, days, expected) => {
    expect(addDays(date, days)).toBe(expected);
  });

  test('rejects an invalid date', () => {
    expect(() => addDays('2026-02-30', 1)).toThrow();
  });
});

describe('weekday and next Monday', () => {
  test('weekday is 0 (Sunday) to 6 (Saturday)', () => {
    expect(weekday('2026-11-18')).toBe(3); // a Wednesday
  });
  test('next Monday after a Wednesday, and after a Monday', () => {
    expect(nextMonday('2026-11-18')).toBe('2026-11-23');
    expect(nextMonday('2026-11-23')).toBe('2026-11-30');
  });
});

describe('months', () => {
  test.each([
    [2026, 11, '2026-11-01', '2026-12-01'],
    [2026, 12, '2026-12-01', '2027-01-01'],
    [2027, 1, '2027-01-01', '2027-02-01'],
  ])('%p-%p runs from %p up to %p', (year, month, start, end) => {
    expect(monthRange(year, month)).toEqual({ start, end });
  });

  test.each([
    [2026, 1, -1, 2025, 12],
    [2026, 12, 1, 2027, 1],
    [2026, 6, -18, 2024, 12],
    [2026, 6, 0, 2026, 6],
  ])('%p-%p shifted by %p is %p-%p', (year, month, delta, y, m) => {
    expect(shiftMonth(year, month, delta)).toEqual({ year: y, month: m });
  });
});

describe('formatDay', () => {
  test('adds the year only when it is not the current one', () => {
    expect(formatDay('2026-11-30')).toBe('Mon 30 Nov');
    expect(formatDay('2026-11-30', '2026-12-01')).toBe('Mon 30 Nov');
    expect(formatDay('2025-12-31', '2026-01-02')).toBe('Wed 31 Dec 2025');
  });
});

describe('monthGrid', () => {
  test('Monday-first weeks padded with empty cells', () => {
    const weeks = monthGrid(2026, 11); // 1 Nov 2026 is a Sunday
    expect(weeks[0]).toEqual([null, null, null, null, null, null, '2026-11-01']);
    expect(weeks.at(-1)).toEqual(['2026-11-30', null, null, null, null, null, null]);
    expect(weeks).toHaveLength(6);
    expect(weeks.flat().filter(Boolean)).toHaveLength(30);
  });

  test('February in a leap year starting on a Monday', () => {
    const weeks = monthGrid(2027, 2); // 1 Feb 2027 is a Monday, not a leap year
    expect(weeks).toHaveLength(4);
    expect(weeks[0]![0]).toBe('2027-02-01');
    expect(monthGrid(2028, 2).flat().filter(Boolean)).toHaveLength(29);
  });
});

test('formatLongDay names the weekday and month in full', () => {
  expect(formatLongDay('2026-11-23')).toBe('Monday, 23 November');
  expect(formatLongDay('2027-01-03')).toBe('Sunday, 3 January');
});
