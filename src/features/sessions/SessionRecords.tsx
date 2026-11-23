import { Trophy } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { useQuery } from '@/db';
import { Card, iconSize, spacing, useColors, Text } from '@/design';
import { getPreferences } from '@/features/profile/preferencesRepository';

import { formatRecordValue, RECORD_LABELS } from './format';
import { recordsForSession } from './recordRepository';

/** Personal records this session set, each a new best at the time. Nothing shown if none. */
export function SessionRecords({ sessionId }: { sessionId: string }) {
  const colors = useColors();
  const records = useQuery((db) => recordsForSession(db, sessionId), [sessionId], ['sessions']);
  const prefs = useQuery((d) => getPreferences(d), [], ['user_profile']);
  const units = {
    weight: prefs.data?.weightUnit ?? 'kg',
    distance: prefs.data?.distanceUnit ?? 'km',
  } as const;
  if (!records.data || records.data.length === 0) return null;

  return (
    <Card style={styles.card}>
      <View style={styles.title}>
        <Trophy size={iconSize.md} color={colors.accent} />
        <Text variant="heading" accessibilityRole="header">
          New records
        </Text>
      </View>
      {records.data.map((r) => (
        <View key={`${r.name}-${r.kind}`} style={styles.row}>
          <Text color="textSecondary" style={styles.flex}>
            {`${r.name} · ${RECORD_LABELS[r.kind]}`}
          </Text>
          <Text variant="heading">{formatRecordValue(r.kind, r.value, units)}</Text>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  title: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
});
