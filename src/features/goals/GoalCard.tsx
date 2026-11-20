import { CircleAlert, CircleCheck } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { colors, radii, spacing, Text } from '@/design';
import { formatDay } from '@/domain/dates';

import { goalTitle, progressText, type Units } from './format';
import type { GoalWithProgress } from './goalRepository';

/** One goal: what it is, a progress bar, and where it stands in words. */
export function GoalProgressRow({
  entry,
  units,
  today,
}: {
  entry: GoalWithProgress;
  units: Units;
  today: string;
}) {
  const { goal, progress } = entry;
  const title = goalTitle(goal, units);
  const status = progressText(goal, progress, units);
  const percent = Math.round(progress.fraction * 100);
  return (
    <View
      style={styles.row}
      accessible
      accessibilityLabel={`${title}. ${status}. ${
        progress.achieved ? 'Achieved' : `${percent}%`
      }${progress.overdue ? '. Past its due date' : ''}`}
    >
      <Text variant="heading">{title}</Text>
      <View style={styles.track}>
        <View
          style={[
            styles.fill,
            { width: `${percent}%` },
            progress.achieved ? styles.fillDone : null,
          ]}
        />
      </View>
      <Text color="textSecondary">{status}</Text>
      {progress.achieved ? (
        <View style={styles.badge}>
          <CircleCheck size={16} color={colors.success} />
          <Text variant="label" color="success">
            Achieved
          </Text>
        </View>
      ) : progress.overdue ? (
        <View style={styles.badge}>
          <CircleAlert size={16} color={colors.warning} />
          <Text variant="label" color="warning">
            {`Was due ${formatDay(goal.dueDate!, today)}`}
          </Text>
        </View>
      ) : goal.dueDate ? (
        <Text variant="caption" color="textMuted">
          {`Due ${formatDay(goal.dueDate, today)}`}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { gap: spacing.xs, paddingVertical: spacing.sm },
  track: { height: 8, borderRadius: radii.pill, backgroundColor: colors.surfaceRaised },
  fill: { height: 8, borderRadius: radii.pill, backgroundColor: colors.accent },
  fillDone: { backgroundColor: colors.success },
  badge: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
});
