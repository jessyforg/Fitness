import { router, useLocalSearchParams } from 'expo-router';
import { Info, SearchX } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { ChipGroup, EmptyState, ErrorState } from '@/components';
import { useDb, useQuery } from '@/db';
import { Button, colors, radii, Screen, spacing, Text, TextField, touchTarget } from '@/design';
import {
  EQUIPMENT,
  EQUIPMENT_LABELS,
  MUSCLE_LABELS,
  MUSCLES,
  type Equipment,
  type Muscle,
} from '@/domain/catalog';
import {
  ExerciseThumbnail,
  exerciseSubtitle,
  listCategories,
  searchExercises,
  type ExerciseSummary,
} from '@/features/catalog';
import { addExercisesToRoutine } from '@/features/plans';

import { addSessionExercises } from './sessionDetailRepository';

const MUSCLE_OPTIONS = MUSCLES.map((m) => ({ value: m, label: MUSCLE_LABELS[m] }));
const EQUIPMENT_OPTIONS = EQUIPMENT.map((e) => ({ value: e, label: EQUIPMENT_LABELS[e] }));

/** Choosing the selected chip again clears that filter. */
const toggle = <T,>(current: T | undefined, value: T) => (current === value ? undefined : value);

/**
 * Picks exercises for a session or a routine: search (words in any order), muscle and equipment
 * filters, the drawing and main muscles on each row. Tap rows to tick several, then add them all
 * in the order they were ticked.
 */
export default function AddExerciseScreen() {
  const { sessionId, routineId, categoryKey } = useLocalSearchParams<{
    sessionId?: string;
    routineId?: string;
    categoryKey?: string;
  }>();
  const db = useDb();
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState<Muscle>();
  const [equipment, setEquipment] = useState<Equipment>();
  const [showAll, setShowAll] = useState(false);
  const [chosen, setChosen] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  // A ref, not state: two taps in the same frame must not both add the exercises.
  const adding = useRef(false);

  const filterKey = showAll ? undefined : categoryKey;
  const results = useQuery(
    async (d) => {
      const categories = filterKey ? await listCategories(d) : [];
      const categoryId = categories.find((c) => c.key === filterKey)?.id;
      return searchExercises(d, { query, categoryId, muscle, equipment });
    },
    [query, filterKey, muscle, equipment],
    ['exercises'],
  );

  const choose = (id: string) =>
    setChosen((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));

  const clearFilters = () => {
    setQuery('');
    setMuscle(undefined);
    setEquipment(undefined);
    setShowAll(true);
  };

  const add = async () => {
    if (adding.current || chosen.length === 0) return;
    adding.current = true;
    setBusy(true);
    setError(undefined);
    try {
      if (routineId) await addExercisesToRoutine(db, routineId, chosen);
      else if (sessionId) await addSessionExercises(db, sessionId, chosen);
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      adding.current = false;
      setBusy(false);
    }
  };

  const count = chosen.length;
  return (
    <Screen scroll={false} bottomSafeArea>
      <View style={styles.controls}>
        <TextField
          label="Search exercises"
          labelHidden
          placeholder="Search exercises"
          value={query}
          onChangeText={setQuery}
        />
        <ChipGroup
          label="Muscle"
          scroll
          options={MUSCLE_OPTIONS}
          selected={muscle ? [muscle] : []}
          onToggle={(v) => setMuscle(toggle(muscle, v as Muscle))}
        />
        <ChipGroup
          label="Equipment"
          scroll
          options={EQUIPMENT_OPTIONS}
          selected={equipment ? [equipment] : []}
          onToggle={(v) => setEquipment(toggle(equipment, v as Equipment))}
        />
        {filterKey ? (
          <Button label="Show all exercises" variant="ghost" onPress={() => setShowAll(true)} />
        ) : null}
      </View>

      {results.error ? (
        <ErrorState message={results.error.message} />
      ) : (
        <FlatList
          style={styles.list}
          data={results.data ?? []}
          keyExtractor={(item) => item.id}
          keyboardShouldPersistTaps="handled"
          ItemSeparatorComponent={Separator}
          extraData={chosen}
          ListEmptyComponent={
            results.data ? (
              <EmptyState
                icon={SearchX}
                title="No exercises match"
                message="Try a different search, clear the filters, or create the exercise in the library."
                action={{ label: 'Clear filters', onPress: clearFilters }}
              />
            ) : undefined
          }
          renderItem={({ item }) => (
            <PickerRow
              exercise={item}
              order={chosen.indexOf(item.id) + 1}
              onToggle={() => choose(item.id)}
            />
          )}
        />
      )}

      <View style={styles.footer}>
        {error ? (
          <Text color="danger" accessibilityRole="alert">
            {error}
          </Text>
        ) : null}
        <Button
          label={
            count === 0
              ? 'Choose exercises'
              : `Add ${count} ${count === 1 ? 'exercise' : 'exercises'}`
          }
          disabled={count === 0}
          loading={busy}
          onPress={() => void add()}
        />
      </View>
    </Screen>
  );
}

/** A tickable exercise; `order` is its place among the ticked ones (0 = not ticked). */
function PickerRow({
  exercise,
  order,
  onToggle,
}: {
  exercise: ExerciseSummary;
  order: number;
  onToggle: () => void;
}) {
  const subtitle = exerciseSubtitle(exercise);
  const checked = order > 0;
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        accessibilityLabel={`${exercise.name}, ${subtitle}`}
        onPress={onToggle}
        style={({ pressed }) => [styles.choose, pressed && styles.pressed]}
      >
        <ExerciseThumbnail mediaUri={exercise.mediaUri} />
        <View style={styles.text}>
          <Text variant="heading">{exercise.name}</Text>
          <Text color="textSecondary">{subtitle}</Text>
        </View>
        <View
          style={[styles.mark, checked && styles.markOn]}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          {checked ? (
            <Text variant="label" color="onAccent">
              {String(order)}
            </Text>
          ) : null}
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`How to do ${exercise.name}`}
        onPress={() => router.push({ pathname: '/library/[id]', params: { id: exercise.id } })}
        style={styles.info}
      >
        <Info size={20} color={colors.textSecondary} />
      </Pressable>
    </View>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  controls: { gap: spacing.sm },
  list: { flex: 1 },
  separator: { height: 1, backgroundColor: colors.border },
  row: { flexDirection: 'row', alignItems: 'center' },
  choose: {
    flex: 1,
    minHeight: touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  pressed: { backgroundColor: colors.surfaceRaised },
  text: { flex: 1 },
  mark: {
    width: 28,
    height: 28,
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: colors.controlBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  info: { width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' },
  footer: { gap: spacing.sm, paddingTop: spacing.sm },
});
