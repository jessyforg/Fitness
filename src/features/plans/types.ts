import type { ExerciseMeasure, TrackingMode } from '@/domain/catalog';

export type RoutineItem = {
  id: string;
  position: number;
  exerciseId: string | null;
  exerciseName: string | null;
  measure: ExerciseMeasure | null;
  targetSets: number | null;
  targetRepsMin: number | null;
  targetRepsMax: number | null;
  targetWeightG: number | null;
  targetHoldS: number | null;
  targetDurationS: number | null;
  targetDistanceM: number | null;
  restS: number | null;
  notes: string | null;
  /** Joined to the next item in a superset. */
  supersetNext: boolean;
};

export type Routine = {
  id: string;
  name: string;
  description: string | null;
  activityTypeId: string;
  activityName: string;
  trackingMode: TrackingMode;
  programId: string | null;
  isBuiltin: boolean;
  archived: boolean;
  items: RoutineItem[];
};

export type RoutineSummary = {
  id: string;
  name: string;
  activityName: string;
  itemCount: number;
  programId: string | null;
};

export type ItemTargets = Partial<
  Pick<
    RoutineItem,
    | 'targetSets'
    | 'targetRepsMin'
    | 'targetRepsMax'
    | 'targetWeightG'
    | 'targetHoldS'
    | 'targetDurationS'
    | 'targetDistanceM'
    | 'restS'
    | 'notes'
  >
>;
