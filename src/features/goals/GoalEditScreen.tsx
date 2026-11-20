import { router, useLocalSearchParams } from 'expo-router';
import { Archive } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { ChipGroup, ErrorState, LoadingState } from '@/components';
import { useDb, useQuery } from '@/db';
import { Button, Card, NumberField, Screen, spacing, Text, TextField } from '@/design';
import { addDays, formatDay } from '@/domain/dates';
import { GOAL_KINDS, type GoalKind } from '@/domain/goals';
import { listActivityTypes, listCategories, searchExercises } from '@/features/catalog';
import { getPreferences } from '@/features/profile/preferencesRepository';
import { useToday } from '@/features/sessions';

import { enteredUnit, fromEntered, GOAL_KIND_LABELS, toEntered, type Units } from './format';
import {
  createGoal,
  getGoal,
  GoalError,
  setGoalArchived,
  updateGoal,
  type GoalWithName,
} from './goalRepository';

/** Read the clock only in event handlers (React Compiler treats Date.now as impure). */
const currentTime = () => Date.now();

const KIND_OPTIONS = GOAL_KINDS.map((k) => ({ value: k, label: GOAL_KIND_LABELS[k] }));
const DUE_WEEKS = [4, 8, 12];
const SESSION_KINDS: GoalKind[] = ['weekly_sessions', 'weekly_minutes', 'monthly_sessions'];

export default function GoalEditScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const goal = useQuery((db) => (id ? getGoal(db, id) : Promise.resolve(null)), [id], []);
  const prefs = useQuery((db) => getPreferences(db), [], ['user_profile']);
  if (goal.error) return <ErrorState message={goal.error.message} />;
  if (goal.loading || !prefs.data) return <LoadingState />;
  const units = { weight: prefs.data.weightUnit, distance: prefs.data.distanceUnit };
  return <GoalForm key={id ?? 'new'} initial={goal.data ?? null} units={units} />;
}

function GoalForm({ initial, units }: { initial: GoalWithName | null; units: Units }) {
  const db = useDb();
  const today = useToday();
  const startDate = initial?.startDate ?? today;
  const [kind, setKind] = useState<GoalKind>(initial?.kind ?? 'weekly_sessions');
  const [target, setTarget] = useState<number | null>(
    initial ? toEntered(initial.kind, initial.targetValue, units) : 3,
  );
  const [categoryId, setCategoryId] = useState(initial?.categoryId ?? null);
  const [activityTypeId, setActivityTypeId] = useState(initial?.activityTypeId ?? null);
  const [exerciseId, setExerciseId] = useState(initial?.exerciseId ?? null);
  const [exerciseName, setExerciseName] = useState(
    initial?.kind === 'exercise_record' ? initial.scopeName : null,
  );
  const [query, setQuery] = useState('');
  const [dueDate, setDueDate] = useState(initial?.dueDate ?? null);
  const [error, setError] = useState<string>();

  const categories = useQuery((d) => listCategories(d), [], ['activity_categories']);
  const distanceTypes = useQuery(
    async (d) => (await listActivityTypes(d)).filter((t) => t.supportsDistance),
    [],
    ['activity_types'],
  );
  const exercises = useQuery(
    (d) => (query.trim() ? searchExercises(d, { query }) : Promise.resolve([])),
    [query],
    ['exercises'],
  );

  const changeKind = (next: GoalKind) => {
    setKind(next);
    setTarget(null);
    setError(undefined);
  };

  const save = async () => {
    setError(undefined);
    if (target === null) {
      setError('Enter a target');
      return;
    }
    const input = {
      kind,
      targetValue: fromEntered(kind, target, units),
      categoryId: SESSION_KINDS.includes(kind) || kind === 'week_streak' ? categoryId : null,
      activityTypeId: kind === 'single_distance' ? activityTypeId : null,
      exerciseId: kind === 'exercise_record' ? exerciseId : null,
      startDate,
      dueDate,
    };
    try {
      if (initial) await updateGoal(db, initial.id, input, currentTime());
      else await createGoal(db, input, currentTime());
      router.back();
    } catch (e) {
      setError(e instanceof GoalError || e instanceof Error ? e.message : String(e));
    }
  };

  const dueOptions = [
    { value: 'none', label: 'No due date' },
    ...DUE_WEEKS.map((w) => ({ value: addDays(startDate, w * 7), label: `In ${w} weeks` })),
  ];
  if (dueDate && !dueOptions.some((o) => o.value === dueDate)) {
    dueOptions.push({ value: dueDate, label: formatDay(dueDate, today) });
  }

  return (
    <Screen bottomSafeArea>
      <ChipGroup
        label="Kind of goal"
        options={KIND_OPTIONS}
        selected={[kind]}
        onToggle={(v) => changeKind(v as GoalKind)}
      />
      <Card style={styles.card}>
        <NumberField
          label="Target"
          unit={enteredUnit(kind, units)}
          accessibilityLabel={`Target in ${enteredUnit(kind, units)}`}
          value={target}
          decimals={
            kind === 'single_distance' || kind === 'exercise_record' || kind === 'body_weight'
              ? 2
              : 0
          }
          min={0}
          max={100_000}
          onChange={setTarget}
        />
        {kind === 'body_weight' ? (
          <Text variant="caption" color="textMuted">
            Progress is measured from your body weight on the start date: a lower target is a loss
            goal, a higher one a gain goal.
          </Text>
        ) : null}
      </Card>

      {SESSION_KINDS.includes(kind) || kind === 'week_streak' ? (
        <ChipGroup
          label="Counts sessions of (optional)"
          scroll
          options={(categories.data ?? []).map((c) => ({ value: c.id, label: c.name }))}
          selected={categoryId ? [categoryId] : []}
          onToggle={(v) => setCategoryId(categoryId === v ? null : v)}
        />
      ) : null}

      {kind === 'single_distance' ? (
        <ChipGroup
          label="Activity (optional)"
          scroll
          options={(distanceTypes.data ?? []).map((t) => ({ value: t.id, label: t.name }))}
          selected={activityTypeId ? [activityTypeId] : []}
          onToggle={(v) => setActivityTypeId(activityTypeId === v ? null : v)}
        />
      ) : null}

      {kind === 'exercise_record' ? (
        <Card style={styles.card}>
          <Text variant="label" color="textSecondary">
            {exerciseName ? `Exercise: ${exerciseName}` : 'Choose an exercise'}
          </Text>
          <TextField
            label="Search exercises"
            labelHidden
            placeholder="Search exercises"
            value={query}
            onChangeText={setQuery}
          />
          <ChipGroup
            label="Results"
            options={(exercises.data ?? [])
              .slice(0, 8)
              .map((e) => ({ value: e.id, label: e.name }))}
            selected={exerciseId ? [exerciseId] : []}
            onToggle={(v) => {
              setExerciseId(v);
              setExerciseName(exercises.data?.find((e) => e.id === v)?.name ?? null);
            }}
          />
        </Card>
      ) : null}

      <ChipGroup
        label="Due"
        options={dueOptions}
        selected={[dueDate ?? 'none']}
        onToggle={(v) => setDueDate(v === 'none' ? null : v)}
      />
      <Text variant="caption" color="textMuted">
        {`Counting from ${formatDay(startDate, today)}.`}
      </Text>

      {error ? (
        <Text color="danger" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <Button label={initial ? 'Save goal' : 'Create goal'} onPress={() => void save()} />
      {initial ? (
        <Button
          label={initial.status === 'archived' ? 'Restore goal' : 'Archive goal'}
          icon={Archive}
          variant="ghost"
          onPress={() =>
            void setGoalArchived(db, initial.id, initial.status !== 'archived', currentTime()).then(
              () => router.back(),
            )
          }
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
});
