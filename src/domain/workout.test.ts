import {
  elapsedSeconds,
  formatDuration,
  formatPace,
  paceSecondsPerUnit,
  restRemaining,
  speedPerHour,
  strengthVolumeGrams,
  type VolumeSet,
} from './workout';

describe('formatDuration', () => {
  test.each([
    [0, '0:00'],
    [5, '0:05'],
    [65, '1:05'],
    [45 * 60 + 7, '45:07'],
    [3600, '1:00:00'],
    [3723, '1:02:03'],
    [-10, '0:00'],
    [59.6, '1:00'],
  ])('%p seconds is %p', (s, text) => {
    expect(formatDuration(s)).toBe(text);
  });
});

describe('elapsedSeconds', () => {
  test('whole seconds between two instants', () => {
    expect(elapsedSeconds(1_000, 62_999)).toBe(61);
  });
  test('never negative when the clock moved backwards', () => {
    expect(elapsedSeconds(10_000, 5_000)).toBe(0);
  });
});

describe('pace and speed', () => {
  test('5 km in 25 minutes is 5:00 per km and 12 km/h', () => {
    expect(paceSecondsPerUnit(5000, 1500, 'km')).toBe(300);
    expect(speedPerHour(5000, 1500, 'km')).toBeCloseTo(12, 10);
  });

  test('miles use 1609.344 m', () => {
    expect(paceSecondsPerUnit(1609, 480, 'mi')).toBeCloseTo(480.08, 1);
    expect(speedPerHour(16093, 3600, 'mi')).toBeCloseTo(10, 2);
  });

  test.each([
    [0, 1500],
    [5000, 0],
    [0, 0],
  ])('distance %p over %p s has no pace or speed', (d, t) => {
    expect(paceSecondsPerUnit(d, t, 'km')).toBeNull();
    expect(speedPerHour(d, t, 'km')).toBeNull();
  });

  test('formatPace rounds to whole seconds and names the unit', () => {
    expect(formatPace(300, 'km')).toBe('5:00 /km');
    expect(formatPace(330.6, 'mi')).toBe('5:31 /mi');
  });
});

describe('strengthVolumeGrams', () => {
  const set = (overrides: Partial<VolumeSet>): VolumeSet => ({
    reps: 10,
    weightG: 50_000,
    completed: true,
    setKind: 'normal',
    loadMode: 'external',
    ...overrides,
  });

  test('sums reps × weight of completed normal sets', () => {
    expect(strengthVolumeGrams([set({}), set({ reps: 5, weightG: 60_000 })])).toBe(800_000);
  });

  test('ignores warm-ups, incomplete sets and missing values', () => {
    expect(
      strengthVolumeGrams([
        set({ setKind: 'warmup' }),
        set({ completed: false }),
        set({ reps: null }),
        set({ weightG: null }),
      ]),
    ).toBe(0);
  });

  test('ignores assisted, weighted-bodyweight and bodyweight sets', () => {
    expect(
      strengthVolumeGrams([
        set({ loadMode: 'assisted' }),
        set({ loadMode: 'weighted' }),
        set({ loadMode: 'bodyweight' }),
      ]),
    ).toBe(0);
  });
});

describe('restRemaining', () => {
  test('counts down from the completed set', () => {
    expect(restRemaining(0, 90, 30_000)).toBe(60);
  });
  test('is zero once the rest is over', () => {
    expect(restRemaining(0, 90, 120_000)).toBe(0);
  });
  test('a clock that moved backwards does not extend rest beyond the target', () => {
    expect(restRemaining(10_000, 90, 0)).toBe(90);
  });
});
