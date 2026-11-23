import { router } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { useQuery } from '@/db';
import { Card, iconSize, ListRow, spacing, useColors, Text } from '@/design';
import { formatDay, toLocalDate } from '@/domain/dates';
import { getPreferences } from '@/features/profile/preferencesRepository';
import {
  currentRecords,
  formatRecordValue,
  formatSet,
  RECORD_LABELS,
  useToday,
} from '@/features/sessions';

import { exerciseHistory } from './historyRepository';

const RECENT = 5;

/** An exercise's current records and its last few sessions; nothing until it has been logged. */
export function ExerciseProgress({ exerciseId }: { exerciseId: string }) {
  const colors = useColors();
  const today = useToday();
  const records = useQuery((db) => currentRecords(db, exerciseId), [exerciseId], ['sessions']);
  const history = useQuery(
    (db) => exerciseHistory(db, exerciseId, RECENT),
    [exerciseId],
    ['sessions'],
  );
  const prefs = useQuery((d) => getPreferences(d), [], ['user_profile']);
  const units = {
    weight: prefs.data?.weightUnit ?? 'kg',
    distance: prefs.data?.distanceUnit ?? 'km',
  } as const;

  const hasRecords = (records.data?.length ?? 0) > 0;
  const hasHistory = (history.data?.length ?? 0) > 0;
  if (!hasRecords && !hasHistory) return null;

  return (
    <>
      {hasRecords ? (
        <Card style={styles.card}>
          <Text variant="heading" accessibilityRole="header">
            Your records
          </Text>
          {records.data!.map((r) => (
            <View key={r.kind} style={styles.row}>
              <View style={styles.flex}>
                <Text color="textSecondary">{RECORD_LABELS[r.kind]}</Text>
                <Text variant="caption" color="textMuted">
                  {formatDay(toLocalDate(r.achievedAt), today)}
                </Text>
              </View>
              <Text variant="heading">{formatRecordValue(r.kind, r.value, units)}</Text>
            </View>
          ))}
        </Card>
      ) : null}
      {hasHistory ? (
        <Card>
          <Text variant="heading" accessibilityRole="header">
            Recent sessions
          </Text>
          {history.data!.map((h) => (
            <ListRow
              key={h.sessionId}
              title={formatDay(h.localDate, today)}
              subtitle={[
                h.best ? `Best ${formatSet(h.best, units.weight)}` : null,
                `${h.completedSets} ${h.completedSets === 1 ? 'set' : 'sets'}`,
              ]
                .filter(Boolean)
                .join(' · ')}
              right={<ChevronRight size={iconSize.md} color={colors.textMuted} />}
              onPress={() =>
                router.push({ pathname: '/session/[id]', params: { id: h.sessionId } })
              }
            />
          ))}
        </Card>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
});
