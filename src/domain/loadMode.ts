import type { ExerciseMeasure } from './catalog';

/**
 * What a set's weight number means:
 * - external: the weight lifted (barbell, dumbbell, machine)
 * - bodyweight: no weight entered
 * - weighted: weight added to bodyweight (belt, vest, plate)
 * - assisted: assistance subtracted from bodyweight (less is harder)
 * Records and volume must only treat `external` as ordinary load.
 */
export const LOAD_MODES = ['external', 'bodyweight', 'weighted', 'assisted'] as const;
export type LoadMode = (typeof LOAD_MODES)[number];

/** Category keys whose exercises are done mainly with bodyweight. */
const BODYWEIGHT_CATEGORIES = ['bodyweight', 'hiit', 'mobility'];

export function defaultLoadMode(categoryKey: string, measure: ExerciseMeasure): LoadMode {
  if (!BODYWEIGHT_CATEGORIES.includes(categoryKey)) return 'external';
  if (measure !== 'reps_weight') return 'bodyweight';
  return categoryKey === 'bodyweight' ? 'weighted' : 'external';
}

/** Label for the weight field; null means the exercise has no weight field. */
export const LOAD_LABELS: Record<LoadMode, string | null> = {
  external: 'Weight',
  bodyweight: null,
  weighted: 'Added weight',
  assisted: 'Assistance',
};
