import { validateExerciseInput, type ExerciseInput } from './exerciseInput';

const valid: ExerciseInput = {
  name: '  Landmine press ',
  categoryId: 'builtin:category:strength',
  equipment: 'barbell',
  measure: 'reps_weight',
  primaryMuscles: ['shoulders'],
  secondaryMuscles: ['triceps'],
  description: '',
};

describe('validateExerciseInput', () => {
  test('accepts valid input and trims text', () => {
    const result = validateExerciseInput(valid);
    expect(result).toEqual({ ok: true, value: { ...valid, name: 'Landmine press' } });
  });

  test('requires a name', () => {
    expect(validateExerciseInput({ ...valid, name: '   ' })).toEqual({
      ok: false,
      errors: { name: 'Enter a name' },
    });
  });

  test('limits the name to 60 characters', () => {
    const result = validateExerciseInput({ ...valid, name: 'x'.repeat(61) });
    expect(result.ok || result.errors.name).toBe('Use 60 characters or fewer');
  });

  test('requires a category', () => {
    const result = validateExerciseInput({ ...valid, categoryId: '' });
    expect(result.ok || result.errors.categoryId).toBe('Choose a category');
  });

  test('requires at least one primary muscle', () => {
    const result = validateExerciseInput({ ...valid, primaryMuscles: [] });
    expect(result.ok || result.errors.primaryMuscles).toBe('Choose at least one primary muscle');
  });

  test('a muscle cannot be both primary and secondary', () => {
    const result = validateExerciseInput({ ...valid, secondaryMuscles: ['shoulders'] });
    expect(result.ok || result.errors.secondaryMuscles).toBe(
      'A muscle cannot be both primary and secondary',
    );
  });

  test('rejects values outside the fixed lists', () => {
    const result = validateExerciseInput({
      ...valid,
      equipment: 'spaceship' as never,
      measure: 'vibes' as never,
      primaryMuscles: ['wings' as never],
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(Object.keys(result.errors).sort()).toEqual(['equipment', 'measure', 'primaryMuscles']);
    }
  });

  test('limits the description to 500 characters', () => {
    const result = validateExerciseInput({ ...valid, description: 'x'.repeat(501) });
    expect(result.ok || result.errors.description).toBe('Use 500 characters or fewer');
  });

  test('reports every problem at once', () => {
    const result = validateExerciseInput({ ...valid, name: '', primaryMuscles: [] });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(Object.keys(result.errors).sort()).toEqual(['name', 'primaryMuscles']);
  });
});

test('collapses repeated spaces inside the name', () => {
  const result = validateExerciseInput({ ...valid, name: '  Landmine    press ' });
  expect(result.ok && result.value.name).toBe('Landmine press');
});
