import { router, useLocalSearchParams } from 'expo-router';
import { Archive, SearchX } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { EmptyState, ErrorState, LoadingState } from '@/components';
import { useDb, useQuery } from '@/db';
import { Button, Card, Chip, ConfirmDialog, Screen, spacing, Text } from '@/design';
import { EQUIPMENT_LABELS, MEASURE_LABELS, MUSCLE_LABELS, type Muscle } from '@/domain/catalog';
import { ExerciseProgress } from '@/features/insights';

import { archiveExercise, getExercise, listCategories } from './catalogRepository';
import { ExerciseFrames } from './ExerciseFrames';

export default function ExerciseDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useDb();
  const exercise = useQuery((d) => getExercise(d, id), [id], ['exercises']);
  const categories = useQuery((d) => listCategories(d), [], ['activity_categories']);
  const [confirming, setConfirming] = useState(false);
  const [archiveError, setArchiveError] = useState<string>();

  if (exercise.error) return <ErrorState message={exercise.error.message} />;
  if (exercise.loading) return <LoadingState />;
  const item = exercise.data;
  if (!item) {
    return (
      <Screen bottomSafeArea>
        <EmptyState icon={SearchX} title="Exercise not found" message="It may have been removed." />
      </Screen>
    );
  }

  const categoryName = categories.data?.find((c) => c.id === item.categoryId)?.name;

  const archive = async () => {
    setConfirming(false);
    try {
      await archiveExercise(db, item.id, Date.now());
      router.back();
    } catch (error) {
      setArchiveError(error instanceof Error ? error.message : String(error));
    }
  };

  return (
    <Screen bottomSafeArea>
      <View style={styles.header}>
        <Text variant="title" accessibilityRole="header">
          {item.name}
        </Text>
        <Text color="textSecondary">
          {[categoryName, EQUIPMENT_LABELS[item.equipment], MEASURE_LABELS[item.measure]]
            .filter(Boolean)
            .join(' · ')}
          {item.isBuiltin ? '' : ' · Custom'}
        </Text>
        {item.archived ? <Text color="warning">Archived</Text> : null}
      </View>

      <ExerciseFrames name={item.name} mediaUri={item.mediaUri} />

      <ExerciseProgress exerciseId={item.id} />

      <MuscleList title="Primary muscles" muscles={item.primaryMuscles} />
      <MuscleList title="Secondary muscles" muscles={item.secondaryMuscles} />

      {item.description ? (
        <Card>
          <Text>{item.description}</Text>
        </Card>
      ) : null}

      {item.instructions.length > 0 ? (
        <View style={styles.section}>
          <Text variant="heading" accessibilityRole="header">
            How to do it
          </Text>
          {item.instructions.map((step, index) => (
            <Text key={index}>{`${index + 1}. ${step}`}</Text>
          ))}
        </View>
      ) : null}

      {!item.isBuiltin && !item.archived ? (
        <>
          <Button
            label="Archive exercise"
            icon={Archive}
            variant="secondary"
            onPress={() => setConfirming(true)}
          />
          {archiveError ? <Text color="danger">{archiveError}</Text> : null}
          <ConfirmDialog
            visible={confirming}
            title="Archive this exercise?"
            message="It will be hidden from the library. Past sessions that used it keep their records."
            confirmLabel="Archive"
            onConfirm={archive}
            onCancel={() => setConfirming(false)}
          />
        </>
      ) : null}
    </Screen>
  );
}

function MuscleList({ title, muscles }: { title: string; muscles: Muscle[] }) {
  if (muscles.length === 0) return null;
  return (
    <View style={styles.section}>
      <Text variant="label" color="textSecondary" accessibilityRole="header">
        {title}
      </Text>
      <View style={styles.chips}>
        {muscles.map((m) => (
          <Chip key={m} label={MUSCLE_LABELS[m]} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.xs },
  section: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
