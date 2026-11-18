import { formatNumber, formatWeight, type WeightUnit } from '@/domain/units';
import { formatDuration } from '@/domain/workout';

import type { PreviousSet } from './types';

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
