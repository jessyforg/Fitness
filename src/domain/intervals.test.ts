import { intervalClock, type IntervalTimer } from './intervals';

const config = { rounds: 3, workS: 40, restS: 20 }; // total 3×40 + 2×20 = 160 s
const T0 = 1_000_000;
const running = (overrides: Partial<IntervalTimer> = {}): IntervalTimer => ({
  startedAt: T0,
  pausedAt: null,
  pausedMs: 0,
  skippedMs: 0,
  ...overrides,
});
const at = (seconds: number) => T0 + seconds * 1000;

describe('intervalClock', () => {
  test('before the timer starts it is ready for round 1', () => {
    expect(intervalClock(config, running({ startedAt: null }), at(5))).toEqual({
      phase: 'ready',
      round: 1,
      remainingS: 40,
      phaseRemainingMs: 40_000,
      roundsCompleted: 0,
      paused: false,
    });
  });

  test.each([
    [0, 'work', 1, 40, 0],
    [10.2, 'work', 1, 30, 0],
    [40, 'rest', 1, 20, 1],
    [59.5, 'rest', 1, 1, 1],
    [60, 'work', 2, 40, 1],
    [130, 'work', 3, 30, 2],
    [159, 'work', 3, 1, 2],
    [160, 'done', 3, 0, 3],
    [500, 'done', 3, 0, 3],
  ])('at %p s: %s, round %p, %p s left, %p rounds done', (s, phase, round, remainingS, done) => {
    expect(intervalClock(config, running(), at(s))).toMatchObject({
      phase,
      round,
      remainingS,
      roundsCompleted: done,
    });
  });

  test('the last round has no rest', () => {
    expect(intervalClock(config, running(), at(150))).toMatchObject({ phase: 'work', round: 3 });
  });

  test('a pause freezes the clock', () => {
    const paused = running({ pausedAt: at(10) });
    expect(intervalClock(config, paused, at(10))).toMatchObject({ remainingS: 30, paused: true });
    expect(intervalClock(config, paused, at(999))).toMatchObject({ remainingS: 30, paused: true });
  });

  test('time spent paused does not count after resuming', () => {
    const resumed = running({ pausedMs: 100_000 });
    expect(intervalClock(config, resumed, at(110))).toMatchObject({
      phase: 'work',
      remainingS: 30,
    });
  });

  test('skipping moves to the next phase', () => {
    const clock = intervalClock(config, running(), at(10));
    const skipped = running({ skippedMs: clock.phaseRemainingMs });
    expect(intervalClock(config, skipped, at(10))).toMatchObject({
      phase: 'rest',
      round: 1,
      remainingS: 20,
      roundsCompleted: 1,
    });
  });

  test('a clock that moved backwards stays at the start', () => {
    expect(intervalClock(config, running(), T0 - 5000)).toMatchObject({
      phase: 'work',
      round: 1,
      remainingS: 40,
    });
  });

  test('one round without rest', () => {
    expect(intervalClock({ rounds: 1, workS: 30, restS: 15 }, running(), at(30))).toMatchObject({
      phase: 'done',
      roundsCompleted: 1,
    });
  });
});
