import { router, useLocalSearchParams } from 'expo-router';
import { CalendarRange, ChevronLeft, ChevronRight, Trophy } from 'lucide-react-native';
import { View } from 'react-native';

import { ErrorState, LoadingState } from '@/components';
import { useQuery } from '@/db';
import {
  Card,
  IconButton,
  iconSize,
  ListRow,
  makeStyles,
  Screen,
  SectionHeader,
  spacing,
  Stat,
  Text,
  useColors,
} from '@/design';
import { summarize } from '@/domain/analytics';
import { formatDay, monthRange, MONTH_NAMES, shiftMonth, toLocalDate } from '@/domain/dates';
import { formatNumber, formatWeight, fromMetres } from '@/domain/units';
import { formatDuration } from '@/domain/workout';
import { getPreferences, type Preferences } from '@/features/profile/preferencesRepository';
import { formatRecordValue, RECORD_LABELS, recordsBetween, useToday } from '@/features/sessions';

import { sessionFacts, setsPerMuscle, topExercises, volumeBetween } from './analyticsRepository';
import { MuscleMap } from './MuscleMap';
import { MuscleBars } from './MuscleSets';

const TOP = 5;

/** "2026-11" for a local date. */
const monthKey = (localDate: string) => localDate.slice(0, 7);

function parseMonth(key: string | undefined): { year: number; month: number } | null {
  const match = /^(\d{4})-(\d{2})$/.exec(key ?? '');
  if (!match) return null;
  const month = Number(match[2]);
  return month >= 1 && month <= 12 ? { year: Number(match[1]), month } : null;
}

const monthName = (year: number, month: number) => `${MONTH_NAMES[month - 1]} ${year}`;

/** Insights → the report for the current month. */
export function MonthlyReportLink({ today }: { today: string }) {
  const colors = useColors();
  const { year, month } = parseMonth(monthKey(today))!;
  return (
    <Card>
      <ListRow
        title="Monthly report"
        subtitle={`${monthName(year, month)}: totals, records and muscles worked`}
        left={<CalendarRange size={iconSize.md} color={colors.accent} />}
        right={<ChevronRight size={iconSize.md} color={colors.textMuted} />}
        onPress={() =>
          router.push({ pathname: '/report/[month]', params: { month: monthKey(today) } })
        }
      />
    </Card>
  );
}

type Report = {
  current: ReturnType<typeof summarize>;
  previous: ReturnType<typeof summarize>;
  volume: number;
  previousVolume: number;
  records: Awaited<ReturnType<typeof recordsBetween>>;
  exercises: Awaited<ReturnType<typeof topExercises>>;
  muscles: Awaited<ReturnType<typeof setsPerMuscle>>;
  prefs: Preferences;
};

/** A month in review, with the change from the month before. Every figure comes from stored rows. */
export default function MonthlyReportScreen() {
  const { month: key } = useLocalSearchParams<{ month: string }>();
  const parsed = parseMonth(key);
  const report = useQuery(
    async (db): Promise<Report | null> => {
      if (!parsed) return null;
      const range = monthRange(parsed.year, parsed.month);
      const before = shiftMonth(parsed.year, parsed.month, -1);
      const previousRange = monthRange(before.year, before.month);
      const facts = await sessionFacts(db, previousRange.start);
      return {
        current: summarize(facts, range),
        previous: summarize(facts, previousRange),
        volume: await volumeBetween(db, range.start, range.end),
        previousVolume: await volumeBetween(db, previousRange.start, previousRange.end),
        records: await recordsBetween(db, range.start, range.end),
        exercises: await topExercises(db, range.start, range.end, TOP),
        muscles: await setsPerMuscle(db, range.start, range.end),
        prefs: await getPreferences(db),
      };
    },
    [key],
    ['sessions', 'user_profile'],
  );

  if (!parsed) return <ErrorState message="This month could not be found." />;
  if (report.error) return <ErrorState message={report.error.message} />;
  if (!report.data) return <LoadingState />;
  return <ReportBody year={parsed.year} month={parsed.month} report={report.data} />;
}

function ReportBody({ year, month, report }: { year: number; month: number; report: Report }) {
  const styles = useStyles();
  const colors = useColors();
  const today = useToday();
  const { current, previous, prefs } = report;
  const prev = shiftMonth(year, month, -1);
  const next = shiftMonth(year, month, 1);
  const thisMonth = monthKey(today);
  const nextKey = `${next.year}-${String(next.month).padStart(2, '0')}`;
  const go = (y: number, m: number) =>
    router.setParams({ month: `${y}-${String(m).padStart(2, '0')}` });

  const change = (now: number, before: number, show: (n: number) => string) => {
    const d = now - before;
    if (d === 0) return `Same as ${MONTH_NAMES[prev.month - 1]}`;
    return `${d > 0 ? '+' : '−'}${show(Math.abs(d))} vs ${MONTH_NAMES[prev.month - 1]}`;
  };
  const weight = (g: number) => formatWeight(g, prefs.weightUnit, 0);
  const distance = (m: number) =>
    `${formatNumber(fromMetres(m, prefs.distanceUnit), 1)} ${prefs.distanceUnit}`;

  return (
    <Screen bottomSafeArea>
      <View style={styles.nav}>
        <IconButton
          icon={ChevronLeft}
          accessibilityLabel={`Previous month, ${monthName(prev.year, prev.month)}`}
          onPress={() => go(prev.year, prev.month)}
        />
        <Text variant="display" accessibilityRole="header" style={styles.month}>
          {monthName(year, month)}
        </Text>
        <IconButton
          icon={ChevronRight}
          accessibilityLabel={`Next month, ${monthName(next.year, next.month)}`}
          disabled={nextKey > thisMonth}
          onPress={() => go(next.year, next.month)}
        />
      </View>

      {current.sessions === 0 ? (
        <Card>
          <Text color="textSecondary">No finished sessions this month.</Text>
        </Card>
      ) : (
        <>
          <Card style={styles.card}>
            <View style={styles.stats}>
              <View style={styles.flex}>
                <Stat label="Sessions" value={String(current.sessions)} />
                <Text variant="caption" color="textMuted">
                  {change(current.sessions, previous.sessions, String)}
                </Text>
              </View>
              <View style={styles.flex}>
                <Stat label="Active time" value={formatDuration(current.activeS)} />
                <Text variant="caption" color="textMuted">
                  {change(current.activeS, previous.activeS, formatDuration)}
                </Text>
              </View>
            </View>
            <View style={styles.stats}>
              <View style={styles.flex}>
                <Stat label="Active days" value={String(current.activeDays)} size="small" />
              </View>
              {report.volume > 0 || report.previousVolume > 0 ? (
                <View style={styles.flex}>
                  <Stat label="Lifted" value={weight(report.volume)} size="small" />
                  <Text variant="caption" color="textMuted">
                    {change(report.volume, report.previousVolume, weight)}
                  </Text>
                </View>
              ) : null}
              {current.distanceM > 0 ? (
                <View style={styles.flex}>
                  <Stat label="Distance" value={distance(current.distanceM)} size="small" />
                </View>
              ) : null}
            </View>
          </Card>

          {report.records.length > 0 ? (
            <>
              <SectionHeader title={`Records (${report.records.length})`} />
              <Card style={styles.card}>
                {report.records.map((r) => (
                  <View key={`${r.sessionId}-${r.name}-${r.kind}`} style={styles.row}>
                    <Trophy size={iconSize.md} color={colors.plateYellow} />
                    <View style={styles.flex}>
                      <Text>{`${r.name} · ${RECORD_LABELS[r.kind]}`}</Text>
                      <Text variant="caption" color="textMuted">
                        {formatDay(toLocalDate(r.achievedAt))}
                      </Text>
                    </View>
                    <Text variant="heading">
                      {formatRecordValue(r.kind, r.value, {
                        weight: prefs.weightUnit,
                        distance: prefs.distanceUnit,
                      })}
                    </Text>
                  </View>
                ))}
              </Card>
            </>
          ) : null}

          {report.exercises.length > 0 ? (
            <>
              <SectionHeader title="Most trained exercises" />
              <Card style={styles.card}>
                {report.exercises.map((e) => (
                  <View key={e.exerciseId} style={styles.row}>
                    <Text style={styles.flex}>{e.name}</Text>
                    <Text color="textSecondary">{`${e.sets} ${e.sets === 1 ? 'set' : 'sets'}`}</Text>
                  </View>
                ))}
              </Card>
            </>
          ) : null}

          {report.muscles.length > 0 ? (
            <>
              <SectionHeader title="Sets per muscle group" />
              <Card style={styles.card}>
                <MuscleMap rows={report.muscles} />
                <MuscleBars rows={report.muscles} empty="" />
              </Card>
            </>
          ) : null}
        </>
      )}
    </Screen>
  );
}

const useStyles = makeStyles(() => ({
  nav: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  month: { flex: 1, textAlign: 'center' },
  card: { gap: spacing.md },
  stats: { flexDirection: 'row', gap: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
}));
