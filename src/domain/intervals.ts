export type IntervalConfig = { rounds: number; workS: number; restS: number };

/** Stored timer state. Everything else is derived from it and the current time. */
export type IntervalTimer = {
  startedAt: number | null;
  pausedAt: number | null;
  /** Total time spent paused before the current pause. */
  pausedMs: number;
  /** Time jumped forward by "skip". */
  skippedMs: number;
};

export type IntervalPhase = 'ready' | 'work' | 'rest' | 'done';

export type IntervalClock = {
  phase: IntervalPhase;
  /** 1-based round being worked or rested after. */
  round: number;
  /** Whole seconds left in the phase (rounded up, as a countdown shows). */
  remainingS: number;
  phaseRemainingMs: number;
  roundsCompleted: number;
  paused: boolean;
};

/**
 * Where an interval workout stands at `now`. Rounds are work then rest, with no rest after
 * the last round. Pure: survives app restarts because it only uses stored timestamps.
 */
export function intervalClock(
  config: IntervalConfig,
  timer: IntervalTimer,
  now: number,
): IntervalClock {
  const workMs = config.workS * 1000;
  const restMs = config.restS * 1000;
  const paused = timer.pausedAt !== null;

  if (timer.startedAt === null) {
    return {
      phase: 'ready',
      round: 1,
      remainingS: config.workS,
      phaseRemainingMs: workMs,
      roundsCompleted: 0,
      paused,
    };
  }

  const elapsed = Math.max(
    0,
    (timer.pausedAt ?? now) - timer.startedAt - timer.pausedMs + timer.skippedMs,
  );
  const total = config.rounds * workMs + (config.rounds - 1) * restMs;
  if (elapsed >= total) {
    return {
      phase: 'done',
      round: config.rounds,
      remainingS: 0,
      phaseRemainingMs: 0,
      roundsCompleted: config.rounds,
      paused,
    };
  }

  const cycle = workMs + restMs;
  const index = Math.floor(elapsed / cycle);
  const within = elapsed - index * cycle;
  const inWork = within < workMs;
  const phaseRemainingMs = inWork ? workMs - within : cycle - within;
  return {
    phase: inWork ? 'work' : 'rest',
    round: index + 1,
    remainingS: Math.ceil(phaseRemainingMs / 1000),
    phaseRemainingMs,
    roundsCompleted: inWork ? index : index + 1,
    paused,
  };
}
