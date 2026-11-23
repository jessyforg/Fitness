import { CircleAlert, CircleCheck } from 'lucide-react-native';
import { View } from 'react-native';

import { iconSize, makeStyles, radii, spacing, useColors, Text } from '@/design';
import { formatDay } from '@/domain/dates';

import { goalTitle, progressText, type Units } from './format';
import type { GoalWithProgress } from './goalRepository';

type RowProps = { entry: GoalWithProgress; units: Units; today: string };

/** What a screen reader says for a goal: the same facts as the row, in one sentence. */
export function goalSpoken({ entry, units }: Omit<RowProps, 'today'>): string {
  const { goal, progress } = entry;
  const percent = Math.round(progress.fraction * 100);
  return `${goalTitle(goal, units)}. ${progressText(goal, progress, units)}. ${
    progress.achieved ? 'Achieved' : `${percent}%`
  }${progress.overdue ? '. Past its due date' : ''}`;
}

/**
 * One goal: what it is, a progress bar, and where it stands in words. Inside a button, pass
 * `inButton` so the button alone is announced (with `goalSpoken` as its label).
 */
export function GoalProgressRow({
  entry,
  units,
  today,
  inButton = false,
}: RowProps & { inButton?: boolean }) {
  const styles = useStyles();
  const colors = useColors();
  const { goal, progress } = entry;
  const title = goalTitle(goal, units);
  const status = progressText(goal, progress, units);
  const percent = Math.round(progress.fraction * 100);
  return (
    <View
      style={styles.row}
      accessible={!inButton}
      accessibilityLabel={inButton ? undefined : goalSpoken({ entry, units })}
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
          <CircleCheck size={iconSize.sm} color={colors.success} />
          <Text variant="label" color="success">
            Achieved
          </Text>
        </View>
      ) : progress.overdue ? (
        <View style={styles.badge}>
          <CircleAlert size={iconSize.sm} color={colors.warning} />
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

const useStyles = makeStyles((c) => ({
  row: { gap: spacing.xs, paddingVertical: spacing.sm },
  track: { height: 8, borderRadius: radii.pill, backgroundColor: c.surfaceRaised },
  fill: { height: 8, borderRadius: radii.pill, backgroundColor: c.accent },
  fillDone: { backgroundColor: c.success },
  badge: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
}));
