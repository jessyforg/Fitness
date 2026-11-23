import { router } from 'expo-router';
import { Plus, Trophy } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { useQuery } from '@/db';
import { Button, Card, iconSize, spacing, useColors, Text } from '@/design';
import { dayStreak, periodRange, summarize } from '@/domain/analytics';
import { addDays, formatDay, toLocalDate } from '@/domain/dates';
import { formatDuration } from '@/domain/workout';
import { activeGoalProgress, GoalProgressRow } from '@/features/goals';
import { HistoryRow, listHistory, sessionFacts, useRowContext } from '@/features/insights';
import { getPreferences } from '@/features/profile/preferencesRepository';
import { formatRecordValue, RECORD_LABELS, recentRecords } from '@/features/sessions';

const RECENT_SESSIONS = 3;
const HOME_GOALS = 3;
const HIGHLIGHT_DAYS = 30;

/** Home once there is history: every number below is computed from stored rows. */
export function Dashboard({ today }: { today: string }) {
  return (
    <>
      <ThisWeek today={today} />
      <Goals today={today} />
      <RecentActivity />
      <Highlights today={today} />
    </>
  );
}

function ThisWeek({ today }: { today: string }) {
  const facts = useQuery((db) => sessionFacts(db), [], ['sessions']);
  const prefs = useQuery((db) => getPreferences(db), [], ['user_profile']);
  if (!facts.data || !prefs.data) return null;
  const week = summarize(facts.data, periodRange('week', today, prefs.data.weekStartsOn));
  const month = summarize(facts.data, periodRange('month', today, prefs.data.weekStartsOn));
  const streak = dayStreak(
    facts.data.map((f) => f.localDate),
    today,
  );
  const tiles: [string, string][] = [
    ['Sessions this week', String(week.sessions)],
    ['Active this week', formatDuration(week.activeS)],
    ['Sessions this month', String(month.sessions)],
    ['Day streak', `${streak} ${streak === 1 ? 'day' : 'days'}`],
  ];
  return (
    <Card style={styles.card}>
      <View style={styles.tiles}>
        {tiles.map(([label, value]) => (
          <View key={label} style={styles.tile} accessible>
            <Text variant="label" color="textSecondary">
              {label}
            </Text>
            <Text variant="numeric">{value}</Text>
          </View>
        ))}
      </View>
    </Card>
  );
}

function Goals({ today }: { today: string }) {
  const goals = useQuery(
    (db) => activeGoalProgress(db, today),
    [today],
    ['goals', 'sessions', 'body_measurements', 'user_profile'],
  );
  const context = useRowContext();
  if (!goals.data) return null;
  if (goals.data.length === 0) {
    return (
      <Button
        label="Set a goal"
        icon={Plus}
        variant="secondary"
        onPress={() => router.push({ pathname: '/goals/edit', params: {} })}
      />
    );
  }
  const units = { weight: context.weightUnit, distance: context.distanceUnit };
  return (
    <Card style={styles.card}>
      <Text variant="heading" accessibilityRole="header">
        Goals
      </Text>
      {goals.data.slice(0, HOME_GOALS).map((entry) => (
        <GoalProgressRow key={entry.goal.id} entry={entry} units={units} today={today} />
      ))}
      <Button
        label={goals.data.length > HOME_GOALS ? `All goals (${goals.data.length})` : 'All goals'}
        variant="ghost"
        onPress={() => router.push('/goals')}
      />
    </Card>
  );
}

function RecentActivity() {
  const recent = useQuery((db) => listHistory(db, { limit: RECENT_SESSIONS }), [], ['sessions']);
  const context = useRowContext();
  if (!recent.data?.length) return null;
  return (
    <Card>
      <Text variant="heading" accessibilityRole="header">
        Recent activity
      </Text>
      {recent.data.map((entry) => (
        <HistoryRow key={entry.id} entry={entry} context={context} />
      ))}
      <Button label="All history" variant="ghost" onPress={() => router.push('/insights')} />
    </Card>
  );
}

/** Records set in the last 30 days. */
function Highlights({ today }: { today: string }) {
  const colors = useColors();
  const since = Date.parse(`${addDays(today, -HIGHLIGHT_DAYS)}T00:00:00`);
  const records = useQuery((db) => recentRecords(db, since, 3), [since], ['sessions']);
  const context = useRowContext();
  if (!records.data?.length) return null;
  const units = { weight: context.weightUnit, distance: context.distanceUnit };
  return (
    <Card style={styles.card}>
      <View style={styles.title}>
        <Trophy size={iconSize.md} color={colors.accent} />
        <Text variant="heading" accessibilityRole="header">
          Recent records
        </Text>
      </View>
      {records.data.map((r) => (
        <View key={`${r.sessionId}-${r.name}-${r.kind}`} style={styles.row}>
          <View style={styles.flex}>
            <Text>{`${r.name} · ${RECORD_LABELS[r.kind]}`}</Text>
            <Text variant="caption" color="textMuted">
              {formatDay(toLocalDate(r.achievedAt), today)}
            </Text>
          </View>
          <Text variant="heading">{formatRecordValue(r.kind, r.value, units)}</Text>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  tile: { minWidth: '45%', flexGrow: 1, gap: 2 },
  title: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
});
