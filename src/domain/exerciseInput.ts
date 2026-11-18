import {
  EQUIPMENT,
  EXERCISE_MEASURES,
  MUSCLES,
  type Equipment,
  type ExerciseMeasure,
  type Muscle,
} from './catalog';

export type ExerciseInput = {
  name: string;
  categoryId: string;
  equipment: Equipment;
  measure: ExerciseMeasure;
  primaryMuscles: Muscle[];
  secondaryMuscles: Muscle[];
  description?: string;
};

export type ExerciseInputErrors = Partial<Record<keyof ExerciseInput, string>>;

export type ValidationResult<T, E> = { ok: true; value: T } | { ok: false; errors: E };

const NAME_MAX = 60;
const DESCRIPTION_MAX = 500;

const isOneOf = <T extends string>(list: readonly T[], value: string): value is T =>
  (list as readonly string[]).includes(value);

/** Trims a name and collapses runs of whitespace to single spaces. */
export function normaliseName(name: string): string {
  return name.replace(/\s+/g, ' ').trim();
}

/**
 * Key for "is this the same name?": Unicode-normalised, whitespace-collapsed, lower-cased.
 * Uses toLowerCase (not toLocaleLowerCase) so the result does not depend on the device locale.
 */
export function nameKey(name: string): string {
  // Guarded: if a JavaScript engine lacks String.prototype.normalize, fall back to the raw text.
  const normalised = typeof name.normalize === 'function' ? name.normalize('NFKC') : name;
  return normaliseName(normalised).toLowerCase();
}

/** Checks a custom exercise form. Returns trimmed values, or one message per invalid field. */
export function validateExerciseInput(
  input: ExerciseInput,
): ValidationResult<ExerciseInput, ExerciseInputErrors> {
  const errors: ExerciseInputErrors = {};
  const name = normaliseName(input.name);
  const description = input.description?.trim() ?? '';

  if (!name) errors.name = 'Enter a name';
  else if (name.length > NAME_MAX) errors.name = `Use ${NAME_MAX} characters or fewer`;

  if (!input.categoryId) errors.categoryId = 'Choose a category';
  if (!isOneOf(EQUIPMENT, input.equipment)) errors.equipment = 'Choose the equipment';
  if (!isOneOf(EXERCISE_MEASURES, input.measure)) errors.measure = 'Choose how it is measured';

  const validMuscles = (list: string[]) => list.every((m) => isOneOf(MUSCLES, m));
  if (input.primaryMuscles.length === 0 || !validMuscles(input.primaryMuscles)) {
    errors.primaryMuscles = 'Choose at least one primary muscle';
  }
  if (!validMuscles(input.secondaryMuscles)) {
    errors.secondaryMuscles = 'Choose muscles from the list';
  } else if (input.secondaryMuscles.some((m) => input.primaryMuscles.includes(m))) {
    errors.secondaryMuscles = 'A muscle cannot be both primary and secondary';
  }

  if (description.length > DESCRIPTION_MAX) {
    errors.description = `Use ${DESCRIPTION_MAX} characters or fewer`;
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { ...input, name, description } };
}
