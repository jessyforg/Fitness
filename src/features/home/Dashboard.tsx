import { router } from 'expo-router';
import { Plus, Trophy } from 'lucide-react-native';
import { View } from 'react-native';

import { useQuery } from '@/db';
import {
  Button,
  Card,
  iconSize,
  makeStyles,
  radii,
  SectionHeader,
  spacing,
  Stat,
  Text,
  useColors,
} from '@/design';
import { dayStreak, periodRange, summarize, trainingWeek, type WeekDay } from '@/domain/analytics';
import { addDays, formatDay, toLocalDate, weekday } from '@/domain/dates';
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
  const styles = useStyles();
  const facts = useQuery((db) => sessionFacts(db), [], ['sessions']);
  const prefs = useQuery((db) => getPreferences(db), [], ['user_profile']);
  if (!facts.data || !prefs.data) return null;
  const week = summarize(facts.data, periodRange('week', today, prefs.data.weekStartsOn));
  const month = summarize(facts.data, periodRange('month', today, prefs.data.weekStartsOn));
  const streak = dayStreak(
    facts.data.map((f) => f.localDate),
    today,
  );
  const days = trainingWeek(facts.data, today, prefs.data.weekStartsOn);
  return (
    <>
      <SectionHeader title="This week" />
      <Card style={styles.card}>
        <WeekStrip days={days} />
        <View style={styles.stats}>
          <View style={styles.flex}>
            <Stat label="Sessions this week" value={String(week.sessions)} />
          </View>
          <View style={styles.flex}>
            <Stat label="Active this week" value={formatDuration(week.activeS)} />
          </View>
        </View>
        <View style={styles.stats}>
          <View style={styles.flex}>
            <Stat label="Sessions this month" value={String(month.sessions)} size="small" />
          </View>
          <View style={styles.flex}>
            <Stat
              label="Day streak"
              value={`${streak} ${streak === 1 ? 'day' : 'days'}`}
              size="small"
            />
          </View>
        </View>
      </Card>
    </>
  );
}

const WEEKDAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

/** Seven days, a filled plate for each day trained; today is ringed. */
function WeekStrip({ days }: { days: WeekDay[] }) {
  const styles = useStyles();
  const trainedDays = days.filter((d) => d.sessions > 0);
  const spoken = trainedDays.map((d) => WEEKDAY_NAMES[weekday(d.date)]).join(', ');
  return (
    <View
      style={styles.week}
      accessible
      accessibilityLabel={`Trained on ${trainedDays.length} of 7 days this week${spoken ? `: ${spoken}` : ''}`}
    >
      {days.map((d) => (
        <View key={d.date} style={styles.day}>
          <Text variant="caption" color={d.isToday ? 'textPrimary' : 'textMuted'}>
            {WEEKDAY_LETTERS[weekday(d.date)]}
          </Text>
          <View
            style={[
              styles.plate,
              d.isFuture && styles.plateFuture,
              d.isToday && styles.plateToday,
              d.sessions > 0 && styles.plateOn,
            ]}
          >
            {d.sessions > 1 ? (
              <Text variant="caption" color="onAccent">
                {String(d.sessions)}
              </Text>
            ) : null}
          </View>
        </View>
      ))}
    </View>
  );
}

function Goals({ today }: { today: string }) {
  const styles = useStyles();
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
    <>
      <SectionHeader
        title="Goals"
        action={{
          label: goals.data.length > HOME_GOALS ? `All goals (${goals.data.length})` : 'All goals',
          onPress: () => router.push('/goals'),
        }}
      />
      <Card style={styles.card}>
        {goals.data.slice(0, HOME_GOALS).map((entry) => (
          <GoalProgressRow key={entry.goal.id} entry={entry} units={units} today={today} />
        ))}
      </Card>
    </>
  );
}

function RecentActivity() {
  const styles = useStyles();
  const recent = useQuery((db) => listHistory(db, { limit: RECENT_SESSIONS }), [], ['sessions']);
  const context = useRowContext();
  if (!recent.data?.length) return null;
  return (
    <>
      <SectionHeader
        title="Recent activity"
        action={{ label: 'All history', onPress: () => router.push('/insights') }}
      />
      <Card padded={false} style={styles.list}>
        {recent.data.map((entry) => (
          <HistoryRow key={entry.id} entry={entry} context={context} />
        ))}
      </Card>
    </>
  );
}

/** Records set in the last 30 days. */
function Highlights({ today }: { today: string }) {
  const styles = useStyles();
  const colors = useColors();
  const since = Date.parse(`${addDays(today, -HIGHLIGHT_DAYS)}T00:00:00`);
  const records = useQuery((db) => recentRecords(db, since, 3), [since], ['sessions']);
  const context = useRowContext();
  if (!records.data?.length) return null;
  const units = { weight: context.weightUnit, distance: context.distanceUnit };
  return (
    <>
      <SectionHeader title="Recent records" />
      <Card style={styles.card}>
        {records.data.map((r) => (
          <View key={`${r.sessionId}-${r.name}-${r.kind}`} style={styles.row}>
            <Trophy size={iconSize.md} color={colors.plateYellow} />
            <View style={styles.flex}>
              <Text>{`${r.name} · ${RECORD_LABELS[r.kind]}`}</Text>
              <Text variant="caption" color="textMuted">
                {formatDay(toLocalDate(r.achievedAt), today)}
              </Text>
            </View>
            <Text variant="numeric">{formatRecordValue(r.kind, r.value, units)}</Text>
          </View>
        ))}
      </Card>
    </>
  );
}

const PLATE = 30;

const useStyles = makeStyles((c) => ({
  card: { gap: spacing.md },
  list: { paddingHorizontal: spacing.lg, paddingVertical: spacing.xs },
  stats: { flexDirection: 'row', gap: spacing.lg },
  week: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { alignItems: 'center', gap: spacing.xs },
  plate: {
    width: PLATE,
    height: PLATE,
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: c.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plateFuture: { borderStyle: 'dashed' },
  plateToday: { borderColor: c.textPrimary },
  plateOn: { backgroundColor: c.accent, borderColor: c.accent },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
}));
