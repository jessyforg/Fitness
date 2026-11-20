import type { DistanceUnit } from './units';

export const FITNESS_LEVELS = ['beginner', 'intermediate', 'advanced'] as const;
export type FitnessLevel = (typeof FITNESS_LEVELS)[number];

export const FITNESS_LEVEL_LABELS: Record<FitnessLevel, string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
};

export const OBJECTIVES = [
  'build_strength',
  'build_muscle',
  'endurance',
  'lose_weight',
  'mobility',
  'general_health',
] as const;
export type Objective = (typeof OBJECTIVES)[number];

export const OBJECTIVE_LABELS: Record<Objective, string> = {
  build_strength: 'Get stronger',
  build_muscle: 'Build muscle',
  endurance: 'Improve endurance',
  lose_weight: 'Lose weight',
  mobility: 'Mobility and flexibility',
  general_health: 'General health',
};

const MM_PER_IN = 25.4;

/** Height is entered in cm with metric distances and in inches with miles; stored in mm. */
export function heightToMm(value: number, unit: DistanceUnit): number {
  return Math.round(unit === 'km' ? value * 10 : value * MM_PER_IN);
}

export function heightFromMm(mm: number, unit: DistanceUnit): number {
  return unit === 'km' ? mm / 10 : mm / MM_PER_IN;
}

/** 50 cm to 2.72 m. */
export function isPlausibleHeight(mm: number): boolean {
  return Number.isInteger(mm) && mm >= 500 && mm <= 2720;
}
