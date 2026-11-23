/**
 * Shading for the muscle map: each muscle gets a level from 0 (not trained) to 4 (as much as
 * the most-trained muscle), by its share of that muscle's sets.
 */
import type { Muscle } from './catalog';

export type HeatLevel = 0 | 1 | 2 | 3 | 4;

export function heatLevel(sets: number, most: number): HeatLevel {
  if (sets <= 0 || most <= 0) return 0;
  const share = sets / most;
  if (share > 0.75) return 4;
  if (share > 0.5) return 3;
  if (share > 0.25) return 2;
  return 1;
}

/** Levels for every muscle in the counts; "full body" is not a region, so it is left out. */
export function heatLevels(counts: { muscle: Muscle; sets: number }[]): Map<Muscle, HeatLevel> {
  const regional = counts.filter((c) => c.muscle !== 'full_body');
  const most = Math.max(0, ...regional.map((c) => c.sets));
  return new Map(regional.map((c) => [c.muscle, heatLevel(c.sets, most)]));
}
