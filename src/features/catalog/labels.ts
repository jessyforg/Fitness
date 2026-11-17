import { EQUIPMENT_LABELS, MUSCLE_LABELS } from '@/domain/catalog';

import type { ActivityCategory, ExerciseSummary } from './types';

/** Categories whose activities are built from exercises, with short chip labels. */
export const EXERCISE_CATEGORY_LABELS: Record<string, string> = {
  strength: 'Strength',
  bodyweight: 'Bodyweight',
  hiit: 'HIIT',
  mobility: 'Mobility',
};

export function exerciseCategories(categories: ActivityCategory[]): ActivityCategory[] {
  return categories.filter((c) => c.key in EXERCISE_CATEGORY_LABELS);
}

/** "Chest · Barbell", plus "Custom" for user-created exercises. */
export function exerciseSubtitle(exercise: ExerciseSummary): string {
  const parts = [
    exercise.primaryMuscles.map((m) => MUSCLE_LABELS[m]).join(', '),
    EQUIPMENT_LABELS[exercise.equipment],
  ];
  if (!exercise.isBuiltin) parts.push('Custom');
  return parts.filter(Boolean).join(' · ');
}
