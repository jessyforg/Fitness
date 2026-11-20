import {
  bestSet,
  heaviestLift,
  estimatedOneRepMax,
  recordsFromCardio,
  recordsFromSets,
  type CardioPerformance,
  type SetPerformance,
} from './records';

let n = 0;
const set = (overrides: Partial<SetPerformance>): SetPerformance => ({
  setId: `set-${++n}`,
  sessionId: 's1',
  at: 1000,
  loadMode: 'external',
  setKind: 'normal',
  completed: true,
  roundNo: null,
  reps: 5,
  weightG: 100_000,
  holdS: null,
  ...overrides,
});

const kinds = (events: { kind: string; value: number }[], kind: string) =>
  events.filter((e) => e.kind === kind).map((e) => e.value);

describe('estimatedOneRepMax', () => {
  test.each([
    [100_000, 1, 100_000],
    [100_000, 5, 116_667],
    [60_000, 10, 80_000],
  ])('%p g × %p reps ≈ %p g', (w, r, expected) => {
    expect(estimatedOneRepMax(w, r)).toBe(expected);
  });

  test.each([0, 11, 20])('is not estimated for %p reps', (reps) => {
    expect(estimatedOneRepMax(100_000, reps)).toBeNull();
  });
});

describe('recordsFromSets', () => {
  test('a heavier set later is a new max weight; a tie is not', () => {
    const events = recordsFromSets([
      set({ at: 1, weightG: 100_000 }),
      set({ at: 2, weightG: 100_000 }),
      set({ at: 3, weightG: 105_000 }),
      set({ at: 4, weightG: 90_000 }),
    ]);
    expect(kinds(events, 'max_weight')).toEqual([100_000, 105_000]);
    expect(events.find((e) => e.kind === 'max_weight' && e.value === 105_000)?.at).toBe(3);
  });

  test('estimated 1RM and set volume progress independently of max weight', () => {
    const events = recordsFromSets([
      set({ at: 1, weightG: 100_000, reps: 3 }),
      set({ at: 2, weightG: 90_000, reps: 10 }), // lighter but more reps
    ]);
    expect(kinds(events, 'max_weight')).toEqual([100_000]);
    expect(kinds(events, 'est_1rm')).toEqual([110_000, 120_000]);
    expect(kinds(events, 'max_set_volume')).toEqual([300_000, 900_000]);
  });

  test('more than 10 reps adds volume but no 1RM estimate', () => {
    const events = recordsFromSets([set({ reps: 15, weightG: 40_000 })]);
    expect(kinds(events, 'est_1rm')).toEqual([]);
    expect(kinds(events, 'max_set_volume')).toEqual([600_000]);
  });

  test.each([
    ['incomplete', { completed: false }],
    ['warm-up', { setKind: 'warmup' as const }],
    ['interval round tick', { roundNo: 2 }],
    ['assisted', { loadMode: 'assisted' as const }],
    ['added weight', { loadMode: 'weighted' as const }],
  ])('a %s set creates no weight record', (_label, overrides) => {
    const events = recordsFromSets([set(overrides)]);
    expect(kinds(events, 'max_weight')).toEqual([]);
    expect(kinds(events, 'est_1rm')).toEqual([]);
    expect(kinds(events, 'max_set_volume')).toEqual([]);
  });

  test('bodyweight sets record max reps; holds record the longest hold', () => {
    const events = recordsFromSets([
      set({ loadMode: 'bodyweight', weightG: null, reps: 8, at: 1 }),
      set({ loadMode: 'bodyweight', weightG: null, reps: 12, at: 2 }),
      set({ loadMode: 'bodyweight', weightG: null, reps: null, holdS: 45, at: 3 }),
      set({ loadMode: 'bodyweight', weightG: null, reps: null, holdS: 60, at: 4 }),
    ]);
    expect(kinds(events, 'max_reps')).toEqual([8, 12]);
    expect(kinds(events, 'max_hold')).toEqual([45, 60]);
    expect(kinds(events, 'max_weight')).toEqual([]);
  });

  test('a weight with no reps logged (e.g. a pre-filled target ticked untouched) sets no record', () => {
    expect(recordsFromSets([set({ reps: null }), set({ weightG: null })])).toEqual([]);
  });

  test('no sets, no records', () => {
    expect(recordsFromSets([])).toEqual([]);
  });
});

describe('recordsFromCardio', () => {
  const run = (o: Partial<CardioPerformance>): CardioPerformance => ({
    sessionId: 's',
    at: 1,
    distanceM: 5000,
    durationS: 1500,
    ...o,
  });

  test('distance, duration and pace (lower is better) each improve on their own', () => {
    const events = recordsFromCardio([
      run({ sessionId: 'a', at: 1, distanceM: 5000, durationS: 1800 }), // 6:00 /km
      run({ sessionId: 'b', at: 2, distanceM: 3000, durationS: 900 }), // 5:00 /km
      run({ sessionId: 'c', at: 3, distanceM: 10_000, durationS: 3600 }), // 6:00 /km
    ]);
    expect(kinds(events, 'longest_distance')).toEqual([5000, 10_000]);
    expect(kinds(events, 'longest_duration')).toEqual([1800, 3600]);
    expect(kinds(events, 'best_pace')).toEqual([360, 300]);
  });

  test('runs under 1 km never set a pace record', () => {
    const events = recordsFromCardio([run({ distanceM: 400, durationS: 60 })]);
    expect(kinds(events, 'best_pace')).toEqual([]);
    expect(kinds(events, 'longest_distance')).toEqual([400]);
  });

  test('missing distance or duration only skips what cannot be computed', () => {
    const events = recordsFromCardio([run({ distanceM: null, durationS: 1200 })]);
    expect(kinds(events, 'longest_duration')).toEqual([1200]);
    expect(kinds(events, 'longest_distance')).toEqual([]);
    expect(kinds(events, 'best_pace')).toEqual([]);
  });
});

describe('bestSet', () => {
  test('heaviest lifted weight wins, then reps', () => {
    const a = set({ weightG: 100_000, reps: 5 });
    const b = set({ weightG: 100_000, reps: 6 });
    const c = set({ weightG: 90_000, reps: 12 });
    expect(bestSet([a, c, b])).toBe(b);
  });

  test('ignores warm-ups, incomplete sets and round ticks', () => {
    const working = set({ weightG: 60_000 });
    expect(
      bestSet([
        set({ weightG: 200_000, setKind: 'warmup' }),
        set({ weightG: 200_000, completed: false }),
        set({ weightG: 200_000, roundNo: 1 }),
        working,
      ]),
    ).toBe(working);
  });

  test('assisted and bodyweight sets compare on reps, holds on seconds', () => {
    const more = set({ loadMode: 'assisted', weightG: 20_000, reps: 10 });
    expect(bestSet([set({ loadMode: 'assisted', weightG: 40_000, reps: 6 }), more])).toBe(more);
    const longer = set({ loadMode: 'bodyweight', weightG: null, reps: null, holdS: 60 });
    expect(bestSet([set({ reps: null, weightG: null, holdS: 30 }), longer])).toBe(longer);
  });

  test('nothing logged, nothing best', () => {
    expect(bestSet([])).toBeNull();
    expect(bestSet([set({ reps: null, weightG: null })])).toBeNull();
  });
});

describe('heaviestLift', () => {
  test('uses the same rules as weight records', () => {
    expect(
      heaviestLift([
        set({ weightG: 80_000 }),
        set({ weightG: 120_000, setKind: 'warmup' }),
        set({ weightG: 110_000, loadMode: 'assisted' }),
        set({ weightG: 100_000, reps: null }),
      ]),
    ).toBe(80_000);
    expect(heaviestLift([])).toBeNull();
  });
});
