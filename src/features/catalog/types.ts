import type { Equipment, ExerciseMeasure, Muscle, TrackingMode } from '@/domain/catalog';

export type ActivityCategory = {
  id: string;
  key: string;
  name: string;
  trackingMode: TrackingMode;
};

export type ActivityType = {
  id: string;
  categoryId: string;
  name: string;
  supportsDistance: boolean;
  isBuiltin: boolean;
};

export type ExerciseSummary = {
  id: string;
  name: string;
  categoryId: string;
  equipment: Equipment;
  primaryMuscles: Muscle[];
  isBuiltin: boolean;
};

export type ExerciseDetail = ExerciseSummary & {
  description: string;
  instructions: string[];
  measure: ExerciseMeasure;
  secondaryMuscles: Muscle[];
  archived: boolean;
};

export type ExerciseFilters = {
  query?: string;
  categoryId?: string;
  muscle?: Muscle;
  equipment?: Equipment;
};
