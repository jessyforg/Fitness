import type { RecordKind } from '@/domain/records';
import {
  formatNumber,
  formatWeight,
  fromMetres,
  type DistanceUnit,
  type WeightUnit,
} from '@/domain/units';
import { formatDuration, formatPace, strengthVolumeGrams } from '@/domain/workout';

import type { PreviousSet, SessionSet } from './types';

/** Total weight lifted in grams: reps × weight of done working sets with ordinary load. */
export function liftedGrams(sets: SessionSet[]): number {
  return strengthVolumeGrams(sets.map((s) => ({ ...s, completed: s.completedAt !== null })));
}

/** "60 kg × 8", "+10 kg × 6" (added), "−20 kg × 6" (assistance), "× 12", "45 s". */
export function formatSet(set: PreviousSet, unit: WeightUnit): string {
  if (set.holdS !== null && set.reps === null) return formatHold(set.holdS);
  const reps = set.reps !== null ? `× ${set.reps}` : '';
  if (set.weightG === null || set.loadMode === 'bodyweight') return reps;
  const weight = formatWeight(set.weightG, unit);
  const prefix = set.loadMode === 'weighted' ? '+' : set.loadMode === 'assisted' ? '−' : '';
  return `${prefix}${weight} ${reps}`.trim();
}

export function formatHold(seconds: number): string {
  return seconds < 60 ? `${formatNumber(seconds, 0)} s` : formatDuration(seconds);
}

export const RECORD_LABELS: Record<RecordKind, string> = {
  max_weight: 'Heaviest weight',
  est_1rm: 'Estimated 1-rep max',
  max_set_volume: 'Best set volume',
  max_reps: 'Most reps',
  max_hold: 'Longest hold',
  longest_distance: 'Longest distance',
  longest_duration: 'Longest session',
  best_pace: 'Fastest pace',
};

/** A record value in the user's units. Pace is stored as seconds per km. */
export function formatRecordValue(
  kind: RecordKind,
  value: number,
  units: { weight: WeightUnit; distance: DistanceUnit },
): string {
  switch (kind) {
    case 'max_weight':
    case 'est_1rm':
      return formatWeight(value, units.weight);
    case 'max_set_volume':
      return formatWeight(value, units.weight, 0);
    case 'max_reps':
      return `${value} reps`;
    case 'max_hold':
      return formatHold(value);
    case 'longest_duration':
      return formatDuration(value);
    case 'longest_distance':
      return `${formatNumber(fromMetres(value, units.distance), 2)} ${units.distance}`;
    case 'best_pace':
      return formatPace(Math.round(value / fromMetres(1000, units.distance)), units.distance);
  }
}
