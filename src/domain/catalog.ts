/** Fixed vocabularies for the activity and exercise catalogue, with display labels. */

export const TRACKING_MODES = ['strength', 'cardio', 'interval', 'mobility', 'general'] as const;
export type TrackingMode = (typeof TRACKING_MODES)[number];

export const MUSCLES = [
  'chest',
  'upper_back',
  'lats',
  'traps',
  'shoulders',
  'biceps',
  'triceps',
  'forearms',
  'core',
  'obliques',
  'lower_back',
  'glutes',
  'quadriceps',
  'hamstrings',
  'calves',
  'adductors',
  'hip_flexors',
  'full_body',
] as const;
export type Muscle = (typeof MUSCLES)[number];

export const MUSCLE_LABELS: Record<Muscle, string> = {
  chest: 'Chest',
  upper_back: 'Upper back',
  lats: 'Lats',
  traps: 'Traps',
  shoulders: 'Shoulders',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearms: 'Forearms',
  core: 'Core',
  obliques: 'Obliques',
  lower_back: 'Lower back',
  glutes: 'Glutes',
  quadriceps: 'Quadriceps',
  hamstrings: 'Hamstrings',
  calves: 'Calves',
  adductors: 'Adductors',
  hip_flexors: 'Hip flexors',
  full_body: 'Full body',
};

export const EQUIPMENT = [
  'none',
  'barbell',
  'dumbbell',
  'kettlebell',
  'machine',
  'cable',
  'band',
  'bodyweight',
  'other',
] as const;
export type Equipment = (typeof EQUIPMENT)[number];

export const EQUIPMENT_LABELS: Record<Equipment, string> = {
  none: 'No equipment',
  barbell: 'Barbell',
  dumbbell: 'Dumbbell',
  kettlebell: 'Kettlebell',
  machine: 'Machine',
  cable: 'Cable',
  band: 'Band',
  // Exercises that need a bar, rings or dip station but no added load.
  bodyweight: 'Bars and rings',
  other: 'Other',
};

export const EXERCISE_MEASURES = ['reps_weight', 'reps', 'hold', 'duration'] as const;
export type ExerciseMeasure = (typeof EXERCISE_MEASURES)[number];

export const MEASURE_LABELS: Record<ExerciseMeasure, string> = {
  reps_weight: 'Reps and weight',
  reps: 'Reps only',
  hold: 'Hold time',
  duration: 'Duration',
};
