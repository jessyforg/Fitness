import { router } from 'expo-router';
import { useState } from 'react';

import { ChipGroup } from '@/components';
import { useDb, useQuery } from '@/db';
import { Button, Screen, Text, TextField } from '@/design';
import {
  EQUIPMENT,
  EQUIPMENT_LABELS,
  EXERCISE_MEASURES,
  MEASURE_LABELS,
  MUSCLE_LABELS,
  MUSCLES,
  type Equipment,
  type ExerciseMeasure,
  type Muscle,
} from '@/domain/catalog';
import type { ExerciseInputErrors } from '@/domain/exerciseInput';

import { createCustomExercise, listCategories } from './catalogRepository';
import { EXERCISE_CATEGORY_LABELS, exerciseCategories } from './labels';

const MUSCLE_OPTIONS = MUSCLES.map((m) => ({ value: m, label: MUSCLE_LABELS[m] }));
const EQUIPMENT_OPTIONS = EQUIPMENT.map((e) => ({ value: e, label: EQUIPMENT_LABELS[e] }));
const MEASURE_OPTIONS = EXERCISE_MEASURES.map((m) => ({ value: m, label: MEASURE_LABELS[m] }));

const toggleIn = <T,>(list: T[], value: T) =>
  list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

export default function NewExerciseScreen() {
  const db = useDb();
  const categories = useQuery((d) => listCategories(d), [], ['activity_categories']);
  const options = exerciseCategories(categories.data ?? []).map((c) => ({
    value: c.id,
    label: EXERCISE_CATEGORY_LABELS[c.key] ?? c.name,
  }));

  const [name, setName] = useState('');
  const [chosenCategory, setCategory] = useState<string>();
  const [equipment, setEquipment] = useState<Equipment>('none');
  const [measure, setMeasure] = useState<ExerciseMeasure>('reps_weight');
  const [primary, setPrimary] = useState<Muscle[]>([]);
  const [secondary, setSecondary] = useState<Muscle[]>([]);
  const [description, setDescription] = useState('');
  const [errors, setErrors] = useState<ExerciseInputErrors>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string>();

  const categoryId = chosenCategory ?? options[0]?.value ?? '';

  const togglePrimary = (muscle: Muscle) => {
    setPrimary((list) => toggleIn(list, muscle));
    // A muscle cannot be both: making it primary removes it from secondary.
    setSecondary((list) => list.filter((m) => m !== muscle));
  };
  const toggleSecondary = (muscle: Muscle) => {
    setSecondary((list) => toggleIn(list, muscle));
    setPrimary((list) => list.filter((m) => m !== muscle));
  };

  const save = async () => {
    if (saving) return;
    setSaving(true);
    setSaveError(undefined);
    try {
      const result = await createCustomExercise(
        db,
        {
          name,
          categoryId,
          equipment,
          measure,
          primaryMuscles: primary,
          secondaryMuscles: secondary,
          description,
        },
        Date.now(),
      );
      if (result.ok) {
        router.replace({ pathname: '/library/[id]', params: { id: result.id } });
        return;
      }
      setErrors(result.errors);
    } catch (error) {
      setSaveError(
        `The exercise could not be saved: ${error instanceof Error ? error.message : String(error)}`,
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen bottomSafeArea>
      <TextField
        label="Name"
        value={name}
        onChangeText={setName}
        maxLength={60}
        error={errors.name}
      />
      <ChipGroup
        label="Category"
        options={options}
        selected={[categoryId]}
        onToggle={setCategory}
        error={errors.categoryId}
      />
      <ChipGroup
        label="Equipment"
        options={EQUIPMENT_OPTIONS}
        selected={[equipment]}
        onToggle={(v) => setEquipment(v as Equipment)}
        error={errors.equipment}
      />
      <ChipGroup
        label="Measured by"
        options={MEASURE_OPTIONS}
        selected={[measure]}
        onToggle={(v) => setMeasure(v as ExerciseMeasure)}
        error={errors.measure}
      />
      <ChipGroup
        label="Primary muscles"
        options={MUSCLE_OPTIONS}
        selected={primary}
        onToggle={(v) => togglePrimary(v as Muscle)}
        accessibilityPrefix="Primary: "
        error={errors.primaryMuscles}
      />
      <ChipGroup
        label="Secondary muscles (optional)"
        options={MUSCLE_OPTIONS}
        selected={secondary}
        onToggle={(v) => toggleSecondary(v as Muscle)}
        accessibilityPrefix="Secondary: "
        error={errors.secondaryMuscles}
      />
      <TextField
        label="Description (optional)"
        value={description}
        onChangeText={setDescription}
        multiline
        maxLength={500}
        error={errors.description}
      />
      {saveError ? (
        <Text color="danger" accessibilityRole="alert">
          {saveError}
        </Text>
      ) : null}
      <Button label="Save exercise" onPress={save} loading={saving} />
    </Screen>
  );
}
