import { StyleSheet } from 'react-native';

import { Card, spacing } from '@/design';

import { DurationField, IntensityPicker, NotesField, SaveError, useSave } from './trackerParts';
import type { SessionDetail } from './types';

/** Timer, effort and notes: for activities without a dedicated tracker yet (HIIT, yoga, sports). */
export function SimpleTracker({ session }: { session: SessionDetail }) {
  const { error, save } = useSave();

  return (
    <>
      <SaveError error={error} />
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
