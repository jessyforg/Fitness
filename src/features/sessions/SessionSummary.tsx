import { CircleCheck } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { useQuery } from '@/db';
import { Card, iconSize, spacing, useColors, Text } from '@/design';
import { formatNumber, formatWeight, fromMetres } from '@/domain/units';
import {
  formatDuration,
  formatPace,
  paceSecondsPerUnit,
  speedPerHour,
  strengthVolumeGrams,
} from '@/domain/workout';
import { getPreferences } from '@/features/profile/preferencesRepository';

import { formatSpeed } from './CardioTracker';
import { formatSet } from './format';
import type { SessionDetail } from './types';

/** Read-only summary of a completed session, computed from what was stored. */
export function SessionSummary({ session }: { session: SessionDetail }) {
  const colors = useColors();
  const prefs = useQuery((d) => getPreferences(d), [], ['user_profile']);
  const weightUnit = prefs.data?.weightUnit ?? 'kg';
  const distanceUnit = prefs.data?.distanceUnit ?? 'km';

  const durationS = session.durationS ?? 0;
  const distanceM = session.cardio?.distanceM ?? 0;
  const pace = paceSecondsPerUnit(distanceM, durationS, distanceUnit);
  const speed = speedPerHour(distanceM, durationS, distanceUnit);
  const allSets = session.exercises.flatMap((e) =>
    e.sets.map((s) => ({ ...s, completed: s.completedAt !== null })),
  );
  const volume = strengthVolumeGrams(allSets);

  const stats: [string, string][] = [['Duration', formatDuration(durationS)]];
  if (distanceM > 0) {
    stats.push([
      'Distance',
      `${formatNumber(fromMetres(distanceM, distanceUnit), 2)} ${distanceUnit}`,
    ]);
  }
  if (pace !== null) stats.push(['Pace', formatPace(pace, distanceUnit)]);
  if (speed !== null) stats.push(['Speed', formatSpeed(speed, distanceUnit)]);
  if (session.cardio?.avgHrBpm)
    stats.push(['Average heart rate', `${session.cardio.avgHrBpm} bpm`]);
  if (session.cardio?.steps) stats.push(['Steps', String(session.cardio.steps)]);
  if (volume > 0) stats.push(['Total lifted', formatWeight(volume, weightUnit, 0)]);
  if (session.intervals) {
    stats.push(['Rounds', `${session.intervals.roundsCompleted} of ${session.intervals.rounds}`]);
  }
  for (const metric of session.metrics) {
    stats.push([
      metric.name,
      metric.unit ? `${metric.value} ${metric.unit}` : String(metric.value),
    ]);
  }
  if (session.intensity) stats.push(['Intensity', `${session.intensity} of 10`]);

  return (
    <>
      <View style={styles.saved}>
        <CircleCheck size={iconSize.md} color={colors.success} />
        <Text color="success">Saved to your history</Text>
      </View>
      <Card style={styles.card}>
        {stats.map(([label, value]) => (
          <View key={label} style={styles.stat}>
            <Text color="textSecondary">{label}</Text>
            <Text variant="heading">{value}</Text>
          </View>
        ))}
      </Card>
      {session.exercises.map((exercise) => {
        const done = exercise.sets.filter((s) => s.completedAt !== null && s.roundNo === null);
        const rounds = exercise.sets
          .filter((s) => s.completedAt !== null && s.roundNo !== null)
          .map((s) => s.roundNo!)
          .sort((a, b) => a - b);
        if (done.length === 0 && rounds.length === 0) return null;
        return (
          <Card key={exercise.id} style={styles.card}>
            <Text variant="heading">{exercise.name}</Text>
            {done.map((set) => (
              <Text key={set.id} color="textSecondary">
                {formatSet(set, weightUnit)}
              </Text>
            ))}
            {rounds.length > 0 ? (
              <Text color="textSecondary">{`Done in rounds ${rounds.join(', ')}`}</Text>
            ) : null}
          </Card>
        );
      })}
      {session.notes ? (
        <Card>
          <Text>{session.notes}</Text>
        </Card>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  saved: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  card: { gap: spacing.sm },
  stat: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
