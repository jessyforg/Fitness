import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useDb, useQuery } from '@/db';
import { Card, Chip, NumberField, spacing, Text } from '@/design';

import { listMetricDefinitions, setSessionMetric } from './intervalRepository';
import {
  DurationField,
  IntensityPicker,
  NotesField,
  SaveError,
  type Save,
  useSave,
} from './trackerParts';
import type { SessionDetail } from './types';

/** Sports and other activities: timer, results (goals, laps…), effort and notes. */
export function SimpleTracker({ session }: { session: SessionDetail }) {
  const { error, save } = useSave();

  return (
    <>
      <SaveError error={error} />
      <Card style={styles.card}>
        <DurationField session={session} save={save} />
      </Card>
      {session.trackingMode === 'general' ? <ResultsCard session={session} save={save} /> : null}
      <IntensityPicker session={session} save={save} />
      <NotesField session={session} save={save} />
    </>
  );
}

/** Numbers for sports and other activities. 0 is a real result; an empty field removes it. */
function ResultsCard({ session, save }: { session: SessionDetail; save: Save }) {
  const db = useDb();
  const definitions = useQuery((d) => listMetricDefinitions(d), [], []);
  // Fields stay for the life of the screen once shown (stored at mount, or added), so
  // clearing one to retype it does not make it disappear mid-edit.
  const [added, setAdded] = useState<string[]>(() => session.metrics.map((m) => m.metricId));
  const shownIds = new Set([...session.metrics.map((m) => m.metricId), ...added]);
  const all = definitions.data ?? [];
  const shown = all.filter((d) => shownIds.has(d.id));
  const available = all.filter((d) => !shownIds.has(d.id));

  return (
    <Card style={styles.card}>
      <Text variant="heading" accessibilityRole="header">
        Results
      </Text>
      {shown.map((definition) => {
        const stored = session.metrics.find((m) => m.metricId === definition.id);
        return (
          <NumberField
            key={definition.id}
            label={definition.name}
            accessibilityLabel={definition.name}
            unit={definition.unit ?? undefined}
            value={stored?.value ?? null}
            min={0}
            max={1_000_000}
            onChange={(v) => save(() => setSessionMetric(db, session.id, definition.id, v))}
          />
        );
      })}
      {available.length > 0 ? (
        <View style={styles.chips}>
          {available.map((definition) => (
            <Chip
              key={definition.id}
              label={`+ ${definition.name}`}
              accessibilityLabel={`Add result: ${definition.name}`}
              onPress={() => setAdded((list) => [...list, definition.id])}
            />
          ))}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, paddingVertical: spacing.xs },
});
