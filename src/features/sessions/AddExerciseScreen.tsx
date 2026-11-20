import { router, useLocalSearchParams } from 'expo-router';
import { SearchX } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { EmptyState } from '@/components';
import { useDb, useQuery } from '@/db';
import { Button, colors, ListRow, Screen, spacing, Text, TextField } from '@/design';
import { getExercise, listCategories, searchExercises } from '@/features/catalog';
import { addRoutineItem } from '@/features/plans';

import { addSessionExercise } from './sessionDetailRepository';

/** Picks an exercise for the active session from the library. */
export default function AddExerciseScreen() {
  const { sessionId, routineId, categoryKey } = useLocalSearchParams<{
    sessionId?: string;
    routineId?: string;
    categoryKey?: string;
  }>();
  const [showAll, setShowAll] = useState(false);
  const db = useDb();
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string>();
  // A ref, not state: two taps in the same frame must not both add the exercise.
  const adding = useRef(false);
  const filterKey = showAll ? undefined : categoryKey;
  const results = useQuery(
    async (d) => {
      const categories = filterKey ? await listCategories(d) : [];
      const categoryId = categories.find((c) => c.key === filterKey)?.id;
      return searchExercises(d, { query, categoryId });
    },
    [query, filterKey],
    ['exercises'],
  );

  const add = async (exerciseId: string) => {
    if (adding.current) return;
    adding.current = true;
    try {
      if (routineId) {
        // Adding to a routine: sensible starting targets for the exercise's measure.
        const exercise = await getExercise(db, exerciseId);
        const timed = exercise?.measure === 'hold' || exercise?.measure === 'duration';
        await addRoutineItem(db, routineId, {
          exerciseId,
          targetSets: 3,
          ...(timed
            ? { targetHoldS: 30, restS: 60 }
            : { targetRepsMin: 8, targetRepsMax: 12, restS: 90 }),
        });
      } else if (sessionId) {
        await addSessionExercise(db, sessionId, exerciseId);
      }
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      adding.current = false;
    }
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
        {filterKey ? (
          <Button label="Show all exercises" variant="ghost" onPress={() => setShowAll(true)} />
        ) : null}
        {error ? <Text color="danger">{error}</Text> : null}
      </View>
      <FlatList
        style={styles.list}
        data={results.data ?? []}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          results.data ? (
            <EmptyState
              icon={SearchX}
              title="No exercises match"
              message="Try a different search, or create the exercise in the library."
            />
          ) : undefined
        }
        renderItem={({ item }) => <ListRow title={item.name} onPress={() => void add(item.id)} />}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  controls: { gap: spacing.sm },
  list: { flex: 1 },
  separator: { height: 1, backgroundColor: colors.border },
});
