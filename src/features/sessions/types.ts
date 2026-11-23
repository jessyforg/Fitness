import type { Equipment, ExerciseMeasure, TrackingMode } from '@/domain/catalog';
import type { IntervalTimer } from '@/domain/intervals';
import type { LoadMode } from '@/domain/loadMode';

export type SessionStatus = 'in_progress' | 'completed' | 'discarded';

export type Session = {
  id: string;
  activityTypeId: string;
  status: SessionStatus;
  title: string;
  startedAt: number;
  endedAt: number | null;
  localDate: string;
  durationS: number | null;
  notes: string | null;
};

export type SetPatch = {
  reps?: number | null;
  weightG?: number | null;
  holdS?: number | null;
  setKind?: 'normal' | 'warmup';
};

export type SessionSet = {
  id: string;
  position: number;
  setKind: 'normal' | 'warmup';
  loadMode: LoadMode;
  reps: number | null;
  weightG: number | null;
  /** Seconds, for hold and duration exercises. */
  holdS: number | null;
  /** Round number for interval sessions. */
  roundNo: number | null;
  completedAt: number | null;
};

export type SessionExercise = {
  id: string;
  exerciseId: string;
  name: string;
  position: number;
  targetRestS: number;
  measure: ExerciseMeasure;
  loadMode: LoadMode;
  mediaUri: string | null;
  equipment: Equipment;
  /** Joined to the next exercise in a superset (see src/domain/supersets.ts). */
  supersetNext: boolean;
  /** Targets copied from the routine the session was started from. */
  targetSets: number | null;
  targetRepsMin: number | null;
  targetRepsMax: number | null;
  targetHoldS: number | null;
  sets: SessionSet[];
};

export type CardioDetails = {
  distanceM: number | null;
  steps: number | null;
  avgHrBpm: number | null;
  maxHrBpm: number | null;
  resistanceLevel: number | null;
  environment: 'indoor' | 'outdoor' | null;
  /** Copied from the routine the session was started from. */
  targetDurationS: number | null;
  targetDistanceM: number | null;
};

export type SessionDetail = Session & {
  intensity: number | null;
  activityName: string;
  supportsDistance: boolean;
  trackingMode: TrackingMode;
  /** Activity category key, e.g. 'running_walking'. */
  categoryKey: string;
  exercises: SessionExercise[];
  cardio: CardioDetails | null;
  intervals: IntervalDetails | null;
  metrics: SessionMetric[];
};

export type IntervalDetails = {
  rounds: number;
  workS: number;
  restS: number;
  roundsCompleted: number;
  timer: IntervalTimer;
};

export type MetricDefinition = { id: string; key: string; name: string; unit: string | null };

export type SessionMetric = {
  metricId: string;
  key: string;
  name: string;
  unit: string | null;
  value: number;
};

export type PreviousSet = {
  reps: number | null;
  weightG: number | null;
  holdS: number | null;
  loadMode: LoadMode;
};
