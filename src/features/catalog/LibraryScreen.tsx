import { router } from 'expo-router';
import { ChevronRight, Plus, SearchX } from 'lucide-react-native';
import { useState } from 'react';
import { FlatList, View } from 'react-native';

import { ChipGroup, EmptyState, ErrorState } from '@/components';
import { useQuery } from '@/db';
import {
  Button,
  iconSize,
  ListRow,
  makeStyles,
  radii,
  Screen,
  spacing,
  useColors,
  TextField,
} from '@/design';
import {
  EQUIPMENT,
  EQUIPMENT_LABELS,
  MUSCLE_LABELS,
  MUSCLES,
  type Equipment,
  type Muscle,
} from '@/domain/catalog';

import { listCategories, searchExercises } from './catalogRepository';
import { DrawingCreditLine, ExerciseThumbnail } from './ExerciseFrames';
import { EXERCISE_CATEGORY_LABELS, exerciseCategories, exerciseSubtitle } from './labels';

const MUSCLE_OPTIONS = MUSCLES.map((m) => ({ value: m, label: MUSCLE_LABELS[m] }));
const EQUIPMENT_OPTIONS = EQUIPMENT.map((e) => ({ value: e, label: EQUIPMENT_LABELS[e] }));

/** Toggles a single-choice filter: choosing the selected value clears it. */
const toggle = <T,>(current: T | undefined, value: T) => (current === value ? undefined : value);

export default function LibraryScreen() {
  const styles = useStyles();
  const colors = useColors();
  const [query, setQuery] = useState('');
  const [categoryId, setCategoryId] = useState<string>();
  const [muscle, setMuscle] = useState<Muscle>();
  const [equipment, setEquipment] = useState<Equipment>();

  const categories = useQuery((db) => listCategories(db), [], ['activity_categories']);
  const results = useQuery(
    (db) => searchExercises(db, { query, categoryId, muscle, equipment }),
    [query, categoryId, muscle, equipment],
    ['exercises'],
  );

  const categoryOptions = exerciseCategories(categories.data ?? []).map((c) => ({
    value: c.id,
    label: EXERCISE_CATEGORY_LABELS[c.key] ?? c.name,
  }));

  const clearFilters = () => {
    setQuery('');
    setCategoryId(undefined);
    setMuscle(undefined);
    setEquipment(undefined);
  };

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
          label="Category"
          scroll
          options={categoryOptions}
          selected={categoryId ? [categoryId] : []}
          onToggle={(v) => setCategoryId(toggle(categoryId, v))}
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
        <Button
          label="New exercise"
          icon={Plus}
          variant="secondary"
          onPress={() => router.push('/library/new')}
        />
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
          ListFooterComponent={results.data?.length ? DrawingCreditLine : undefined}
          ListEmptyComponent={
            results.data ? (
              <EmptyState
                icon={SearchX}
                title="No exercises match"
                message="Try a different search or clear the filters."
                action={{ label: 'Clear filters', onPress: clearFilters }}
              />
            ) : undefined
          }
          renderItem={({ item }) => (
            <ListRow
              title={item.name}
              subtitle={exerciseSubtitle(item)}
              left={<ExerciseThumbnail mediaUri={item.mediaUri} />}
              right={<ChevronRight size={iconSize.md} color={colors.textMuted} />}
              onPress={() => router.push({ pathname: '/library/[id]', params: { id: item.id } })}
            />
          )}
        />
      )}
    </Screen>
  );
}

function Separator() {
  const styles = useStyles();
  return <View style={styles.separator} />;
}

const useStyles = makeStyles((c) => ({
  controls: { gap: spacing.md },
  list: {
    flex: 1,
    borderTopWidth: 1,
    borderTopColor: c.border,
    borderRadius: radii.sm,
  },
  separator: { height: 1, backgroundColor: c.border },
}));
