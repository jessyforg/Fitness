import type { LoadMode } from './loadMode';

export type RecordKind =
  | 'max_weight'
  | 'est_1rm'
  | 'max_reps'
  | 'max_set_volume'
  | 'max_hold'
  | 'longest_distance'
  | 'longest_duration'
  | 'best_pace';

export type RecordEvent = {
  kind: RecordKind;
  /** Grams, reps, grams × reps, seconds, metres, or seconds per km (pace), by kind. */
  value: number;
  sessionId: string;
  setId: string | null;
  at: number;
};

export type SetPerformance = {
  setId: string;
  sessionId: string;
  /** When it happened; events are processed in this order (ties keep input order). */
  at: number;
  loadMode: LoadMode;
  setKind: 'normal' | 'warmup';
  completed: boolean;
  roundNo: number | null;
  reps: number | null;
  weightG: number | null;
  holdS: number | null;
};

export type CardioPerformance = {
  sessionId: string;
  at: number;
  distanceM: number | null;
  durationS: number | null;
};

/** Pace records need at least this distance, so short efforts don't dominate. */
export const MIN_PACE_DISTANCE_M = 1000;

/** Epley estimate in grams, rounded; only for 1–10 reps where it is reasonably reliable. */
export function estimatedOneRepMax(weightG: number, reps: number): number | null {
  if (!Number.isInteger(reps) || reps < 1 || reps > 10) return null;
  if (reps === 1) return weightG;
  return Math.round(weightG * (1 + reps / 30));
}

/** Tracks the best value per kind and emits an event each time it strictly improves. */
function tracker(lowerIsBetter: Partial<Record<RecordKind, boolean>> = {}) {
  const best = new Map<RecordKind, number>();
  const events: RecordEvent[] = [];
  const offer = (kind: RecordKind, value: number, base: Omit<RecordEvent, 'kind' | 'value'>) => {
    const current = best.get(kind);
    const better =
      current === undefined || (lowerIsBetter[kind] ? value < current : value > current);
    if (better) {
      best.set(kind, value);
      events.push({ kind, value, ...base });
    }
  };
  return { offer, events };
}

const byTime = <T extends { at: number }>(items: T[]) =>
  items.map((item, i) => ({ item, i })).sort((a, b) => a.item.at - b.item.at || a.i - b.i);

/**
 * Record timeline for one exercise. Counts completed working sets only (no warm-ups, no
 * interval round ticks). Weight records use lifted weight only: assistance and added weight
 * are not ordinary load.
 */
export function recordsFromSets(sets: SetPerformance[]): RecordEvent[] {
  const { offer, events } = tracker();
  for (const { item: s } of byTime(sets)) {
    if (!s.completed || s.setKind !== 'normal' || s.roundNo !== null) continue;
    const base = { sessionId: s.sessionId, setId: s.setId, at: s.at };
    if (
      s.loadMode === 'external' &&
      s.weightG !== null &&
      s.weightG > 0 &&
      s.reps !== null &&
      s.reps > 0
    ) {
      offer('max_weight', s.weightG, base);
      const e1rm = estimatedOneRepMax(s.weightG, s.reps);
      if (e1rm !== null) offer('est_1rm', e1rm, base);
      offer('max_set_volume', s.weightG * s.reps, base);
    }
    if (s.loadMode === 'bodyweight' && s.reps !== null && s.reps > 0) {
      offer('max_reps', s.reps, base);
    }
    if (s.holdS !== null && s.holdS > 0 && s.reps === null) {
      offer('max_hold', s.holdS, base);
    }
  }
  return events;
}

/** Record timeline for one cardio activity type. Pace is seconds per km; lower is better. */
export function recordsFromCardio(sessions: CardioPerformance[]): RecordEvent[] {
  const { offer, events } = tracker({ best_pace: true });
  for (const { item: c } of byTime(sessions)) {
    const base = { sessionId: c.sessionId, setId: null, at: c.at };
    if (c.distanceM !== null && c.distanceM > 0) offer('longest_distance', c.distanceM, base);
    if (c.durationS !== null && c.durationS > 0) offer('longest_duration', c.durationS, base);
    if (
      c.distanceM !== null &&
      c.durationS !== null &&
      c.distanceM >= MIN_PACE_DISTANCE_M &&
      c.durationS > 0
    ) {
      offer('best_pace', Math.round(c.durationS / (c.distanceM / 1000)), base);
    }
  }
  return events;
}

type SetShape = Pick<
  SetPerformance,
  'loadMode' | 'setKind' | 'completed' | 'roundNo' | 'reps' | 'weightG' | 'holdS'
>;

/**
 * The set to show as "best" for an exercise in one session: among counted sets (completed,
 * working, not round ticks), the heaviest lifted weight (then most reps); with no lifted
 * weight, the most reps; then the longest hold. Null when nothing counted.
 */
export function bestSet<T extends SetShape>(sets: T[]): T | null {
  const counted = sets.filter((s) => s.completed && s.setKind === 'normal' && s.roundNo === null);
  const score = (s: T): [number, number, number] => {
    const lifted = s.loadMode === 'external' && (s.weightG ?? 0) > 0 && (s.reps ?? 0) > 0;
    return [lifted ? (s.weightG ?? 0) : -1, s.reps ?? -1, s.holdS ?? -1];
  };
  let best: T | null = null;
  let bestScore: [number, number, number] | null = null;
  for (const s of counted) {
    const sc = score(s);
    if (sc[1] <= 0 && sc[2] <= 0) continue;
    if (
      !bestScore ||
      sc[0] > bestScore[0] ||
      (sc[0] === bestScore[0] &&
        (sc[1] > bestScore[1] || (sc[1] === bestScore[1] && sc[2] > bestScore[2])))
    ) {
      best = s;
      bestScore = sc;
    }
  }
  return best;
}

/** The heaviest set that would count as a weight record (lifted weight with logged reps). */
export function heaviestLift(sets: SetShape[]): number | null {
  let best: number | null = null;
  for (const s of sets) {
    if (!s.completed || s.setKind !== 'normal' || s.roundNo !== null) continue;
    if (s.loadMode !== 'external' || !s.weightG || !s.reps) continue;
    if (best === null || s.weightG > best) best = s.weightG;
  }
  return best;
}
