import type { LoadMode } from './loadMode';
import { fromMetres, type DistanceUnit } from './units';

const pad = (n: number) => String(n).padStart(2, '0');

/** "0:05", "45:07", "1:02:03". Negative values show as 0:00. */
export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/** Whole seconds from `fromMs` to `nowMs`; 0 if the clock moved backwards. */
export function elapsedSeconds(fromMs: number, nowMs: number): number {
  return Math.max(0, Math.floor((nowMs - fromMs) / 1000));
}

/** Seconds per km or mile, or null without both distance and duration. */
export function paceSecondsPerUnit(
  distanceM: number,
  durationS: number,
  unit: DistanceUnit,
): number | null {
  if (distanceM <= 0 || durationS <= 0) return null;
  return durationS / fromMetres(distanceM, unit);
}

/** km/h or mph, or null without both distance and duration. */
export function speedPerHour(
  distanceM: number,
  durationS: number,
  unit: DistanceUnit,
): number | null {
  if (distanceM <= 0 || durationS <= 0) return null;
  return fromMetres(distanceM, unit) / (durationS / 3600);
}

export function formatPace(secondsPerUnit: number, unit: DistanceUnit): string {
  return `${formatDuration(secondsPerUnit)} /${unit}`;
}

export type VolumeSet = {
  reps: number | null;
  weightG: number | null;
  completed: boolean;
  setKind: 'normal' | 'warmup';
  loadMode: LoadMode;
};

/**
 * Training volume in grams: reps × weight over completed working sets with lifted weight.
 * Assisted, weighted-bodyweight and bodyweight sets are excluded because their weight
 * number is not the load moved.
 */
export function strengthVolumeGrams(sets: VolumeSet[]): number {
  return sets.reduce((total, s) => {
    if (!s.completed || s.setKind !== 'normal' || s.loadMode !== 'external') return total;
    if (s.reps === null || s.weightG === null) return total;
    return total + s.reps * s.weightG;
  }, 0);
}

/** Seconds of rest left after a set completed at `completedAtMs`, between 0 and the target. */
export function restRemaining(completedAtMs: number, targetS: number, nowMs: number): number {
  return Math.min(targetS, Math.max(0, targetS - elapsedSeconds(completedAtMs, nowMs)));
}
