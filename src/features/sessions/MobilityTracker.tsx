import { router } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { StyleSheet } from 'react-native';

import { useQuery } from '@/db';
import { Button, Card, spacing } from '@/design';
import { getPreferences } from '@/features/profile/preferencesRepository';

import { ExerciseCard } from './StrengthTracker';
import { DurationField, IntensityPicker, NotesField, SaveError, useSave } from './trackerParts';
import type { SessionDetail } from './types';

/** Yoga, mobility, stretching, pilates: poses and stretches held for time, no rest timer. */
export function MobilityTracker({ session }: { session: SessionDetail }) {
  const prefs = useQuery((db) => getPreferences(db), [], ['user_profile']);
  const unit = prefs.data?.weightUnit ?? 'kg';
  const { error, save } = useSave();

  return (
    <>
      <SaveError error={error} />
      {session.exercises.map((exercise) => (
        <ExerciseCard
          key={exercise.id}
          sessionId={session.id}
          exercise={exercise}
          unit={unit}
          save={save}
        />
      ))}
      <Button
        label="Add pose or exercise"
        icon={Plus}
        variant="secondary"
        onPress={() =>
          router.push({
            pathname: '/session/add-exercise',
            params: { sessionId: session.id, categoryKey: 'mobility' },
          })
        }
      />
      <Card style={styles.card}>
        <DurationField session={session} save={save} />
      </Card>
      <IntensityPicker session={session} save={save} />
      <NotesField session={session} save={save} />
    </>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
});
