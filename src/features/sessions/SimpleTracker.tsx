import { StyleSheet, View } from 'react-native';

import { useDb } from '@/db';
import { Card, Chip, spacing, Text } from '@/design';

import { updateSessionFields } from './sessionDetailRepository';
import { DurationField, NotesField, SaveError, useSave } from './trackerParts';
import type { SessionDetail } from './types';

const LEVELS = Array.from({ length: 10 }, (_, i) => i + 1);

/** Timer, effort and notes: for activities without a dedicated tracker yet (HIIT, yoga, sports). */
export function SimpleTracker({ session }: { session: SessionDetail }) {
  const db = useDb();
  const { error, save } = useSave();

  return (
    <>
      <SaveError error={error} />
      <Card style={styles.card}>
        <DurationField session={session} save={save} />
      </Card>
      <Card style={styles.card}>
        <Text variant="label" color="textSecondary" accessibilityRole="header">
          How hard was it? (1 easy – 10 maximal)
        </Text>
        <View style={styles.levels}>
          {LEVELS.map((level) => (
            <Chip
              key={level}
              label={String(level)}
              accessibilityLabel={`Intensity ${level} of 10`}
              selected={session.intensity === level}
              onPress={() =>
                save(() =>
                  updateSessionFields(db, session.id, {
                    intensity: session.intensity === level ? null : level,
                  }),
                )
              }
            />
          ))}
        </View>
      </Card>
      <NotesField session={session} save={save} />
    </>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  levels: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, paddingVertical: spacing.xs },
});
