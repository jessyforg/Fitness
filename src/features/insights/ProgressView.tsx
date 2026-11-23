import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ChartCard, ChipGroup, ErrorState, type ChartPoint } from '@/components';
import { useQuery } from '@/db';
import { Button, Card, Chip, makeStyles, radii, spacing, Text } from '@/design';
import {
  bestDayStreak,
  categorySplit,
  completionRate,
  dayStreak,
  periodRange,
  summarize,
  weeklyCounts,
  weekStreak,
  type PeriodKind,
  type SessionFact,
} from '@/domain/analytics';
import { addDays, formatDay } from '@/domain/dates';
import { formatNumber, fromGrams, fromMetres } from '@/domain/units';
import { formatDuration, formatPace, paceSecondsPerUnit } from '@/domain/workout';
import { listMeasurements } from '@/features/body';
import { getPreferences, type Preferences } from '@/features/profile/preferencesRepository';
import { useToday } from '@/features/sessions';

import {
  cardioActivities,
  cardioSeries,
  loggedExercises,
  scheduledSince,
  sessionFacts,
  strengthSeries,
} from './analyticsRepository';
import { MonthlyReportLink } from './MonthlyReport';
import { MuscleSetsCard } from './MuscleSets';

const PERIODS: { value: PeriodKind; label: string; previous: string }[] = [
  { value: 'week', label: 'This week', previous: 'last week' },
  { value: 'month', label: 'This month', previous: 'last month' },
  { value: 'year', label: 'This year', previous: 'last year' },
];
const WEEKS = 12;
const SERIES_POINTS = 20;
const COMPLETION_DAYS = 28;

const shortDay = (localDate: string) => formatDay(localDate).slice(4); // "16 Nov"

/** Analytics computed from finished sessions; every number traces back to stored rows. */
export function ProgressView() {
  const today = useToday();
  const facts = useQuery((db) => sessionFacts(db), [], ['sessions']);
  const prefs = useQuery((db) => getPreferences(db), [], ['user_profile']);

  if (facts.error) return <ErrorState message={facts.error.message} />;
  if (!facts.data || !prefs.data) return null;

  return (
    <>
      <PeriodSummary facts={facts.data} prefs={prefs.data} today={today} />
      <MonthlyReportLink today={today} />
      <MuscleSetsCard today={today} weekStartsOn={prefs.data.weekStartsOn} />
      <WeeklyChart facts={facts.data} prefs={prefs.data} today={today} />
      <Consistency facts={facts.data} prefs={prefs.data} today={today} />
      <StrengthProgress prefs={prefs.data} />
      <CardioProgress prefs={prefs.data} />
      <BodyProgress prefs={prefs.data} />
    </>
  );
}

type Props = { facts: SessionFact[]; prefs: Preferences; today: string };

function distanceText(metres: number, prefs: Preferences) {
  return `${formatNumber(fromMetres(metres, prefs.distanceUnit), 2)} ${prefs.distanceUnit}`;
}

function delta(now: number, before: number, unit: (n: number) => string) {
  const d = now - before;
  if (d === 0) return 'same as';
  return `${d > 0 ? '+' : '−'}${unit(Math.abs(d))} vs`;
}

function PeriodSummary({ facts, prefs, today }: Props) {
  const styles = useStyles();
  const [period, setPeriod] = useState<PeriodKind>('week');
  const meta = PERIODS.find((p) => p.value === period)!;
  const range = periodRange(period, today, prefs.weekStartsOn);
  const current = summarize(facts, range);
  const previous = summarize(facts, periodRange(period, today, prefs.weekStartsOn, -1));
  const split = categorySplit(
    facts.filter((f) => f.localDate >= range.start && f.localDate < range.end),
  );
  const minutes = (s: number) => formatDuration(s);

  const tiles: { label: string; value: string; change: string }[] = [
    {
      label: 'Sessions',
      value: String(current.sessions),
      change: `${delta(current.sessions, previous.sessions, String)} ${meta.previous}`,
    },
    {
      label: 'Active time',
      value: minutes(current.activeS),
      change: `${delta(current.activeS, previous.activeS, minutes)} ${meta.previous}`,
    },
    {
      label: 'Active days',
      value: String(current.activeDays),
      change: `${delta(current.activeDays, previous.activeDays, String)} ${meta.previous}`,
    },
  ];
  if (current.distanceM > 0 || previous.distanceM > 0) {
    tiles.push({
      label: 'Distance',
      value: distanceText(current.distanceM, prefs),
      change: `${delta(current.distanceM, previous.distanceM, (m) => distanceText(m, prefs))} ${meta.previous}`,
    });
  }

  return (
    <Card style={styles.card}>
      <View style={styles.chips}>
        {PERIODS.map((p) => (
          <Chip
            key={p.value}
            label={p.label}
            selected={period === p.value}
            onPress={() => setPeriod(p.value)}
          />
        ))}
      </View>
      <View style={styles.tiles}>
        {tiles.map((t) => (
          <View key={t.label} style={styles.tile} accessible>
            <Text variant="label" color="textSecondary">
              {t.label}
            </Text>
            <Text variant="numeric">{t.value}</Text>
            <Text variant="caption" color="textMuted">
              {t.change}
            </Text>
          </View>
        ))}
      </View>
      {split.length > 0 ? (
        <View style={styles.split}>
          <Text variant="label" color="textSecondary" accessibilityRole="header">
            By category
          </Text>
          {split.map((c) => (
            <View
              key={c.categoryId}
              style={styles.splitRow}
              accessible
              accessibilityLabel={`${c.name}: ${c.sessions} ${c.sessions === 1 ? 'session' : 'sessions'}`}
            >
              <View style={styles.splitText}>
                <Text style={styles.flex}>{c.name}</Text>
                <Text color="textSecondary">{String(c.sessions)}</Text>
              </View>
              <View style={styles.track}>
                <View
                  style={[styles.fill, { width: `${(c.sessions / split[0]!.sessions) * 100}%` }]}
                />
              </View>
            </View>
          ))}
        </View>
      ) : (
        <Text color="textSecondary">{`No sessions ${meta.label.toLowerCase()} yet.`}</Text>
      )}
    </Card>
  );
}

function WeeklyChart({ facts, prefs, today }: Props) {
  const weeks = weeklyCounts(facts, today, prefs.weekStartsOn, WEEKS);
  const points: ChartPoint[] = weeks.map((w, i) => ({
    label: i % 3 === 0 ? shortDay(w.weekStart) : '',
    name: `Week of ${formatDay(w.weekStart, today)}`,
    value: w.sessions,
    valueText: `${w.sessions} ${w.sessions === 1 ? 'session' : 'sessions'}`,
  }));
  return (
    <ChartCard
      title="Sessions per week"
      subtitle={`Last ${WEEKS} weeks`}
      kind="bar"
      points={points}
    />
  );
}

function Consistency({ facts, prefs, today }: Props) {
  const styles = useStyles();
  const scheduled = useQuery(
    (db) => scheduledSince(db, addDays(today, -COMPLETION_DAYS)),
    [today],
    ['scheduled_activities', 'sessions'],
  );
  const dates = facts.map((f) => f.localDate);
  const completion = completionRate(scheduled.data ?? [], today);
  const rows: [string, string][] = [
    ['Current day streak', days(dayStreak(dates, today))],
    ['Best day streak', days(bestDayStreak(dates))],
    ['Weeks in a row with a session', String(weekStreak(dates, today, prefs.weekStartsOn, 1))],
  ];
  if (completion.rate !== null) {
    rows.push([
      `Planned days done (last ${COMPLETION_DAYS} days)`,
      `${completion.completed} of ${completion.total} · ${Math.round(completion.rate * 100)}%`,
    ]);
  }
  return (
    <Card style={styles.card}>
      <Text variant="heading" accessibilityRole="header">
        Consistency
      </Text>
      {rows.map(([label, value]) => (
        <View key={label} style={styles.statRow}>
          <Text color="textSecondary" style={styles.flex}>
            {label}
          </Text>
          <Text variant="heading">{value}</Text>
        </View>
      ))}
    </Card>
  );
}

const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;

function StrengthProgress({ prefs }: { prefs: Preferences }) {
  const exercises = useQuery((db) => loggedExercises(db), [], ['sessions']);
  const [chosen, setChosen] = useState<string>();
  const exerciseId = chosen ?? exercises.data?.[0]?.id;
  const series = useQuery(
    (db) => (exerciseId ? strengthSeries(db, exerciseId) : Promise.resolve([])),
    [exerciseId],
    ['sessions'],
  );
  if (!exercises.data?.length || !exerciseId) return null;
  const unit = prefs.weightUnit;
  const points: ChartPoint[] = (series.data ?? []).slice(-SERIES_POINTS).map((p, i, all) => {
    const value = Math.round(fromGrams(p.heaviestG, unit) * 10) / 10;
    return {
      label: i === 0 || i === all.length - 1 ? shortDay(p.localDate) : '',
      name: formatDay(p.localDate),
      value,
      valueText: `${formatNumber(value, 1)} ${unit}`,
    };
  });
  const name = exercises.data.find((e) => e.id === exerciseId)?.name ?? '';

  return (
    <>
      <ChipGroup
        label="Strength: exercise"
        scroll
        options={exercises.data.map((e) => ({ value: e.id, label: e.name }))}
        selected={[exerciseId]}
        onToggle={setChosen}
      />
      <ChartCard
        title={`${name}: heaviest set`}
        subtitle={`Lifted weight per session, in ${unit}. Warm-ups, assisted and added-weight sets are not counted.`}
        kind="line"
        points={points}
      />
      <Button
        label={`${name} records and history`}
        variant="ghost"
        onPress={() => router.push({ pathname: '/library/[id]', params: { id: exerciseId } })}
      />
    </>
  );
}

function CardioProgress({ prefs }: { prefs: Preferences }) {
  const activities = useQuery((db) => cardioActivities(db), [], ['sessions']);
  const [chosen, setChosen] = useState<string>();
  const activityId = chosen ?? activities.data?.[0]?.id;
  const series = useQuery(
    (db) => (activityId ? cardioSeries(db, activityId) : Promise.resolve([])),
    [activityId],
    ['sessions'],
  );
  if (!activities.data?.length || !activityId) return null;
  const unit = prefs.distanceUnit;
  const name = activities.data.find((a) => a.id === activityId)?.name ?? '';
  // Sessions without a distance are missing from these charts, not zero.
  const withDistance = (series.data ?? [])
    .filter((p) => (p.distanceM ?? 0) > 0)
    .slice(-SERIES_POINTS);
  const label = (i: number, all: unknown[], date: string) =>
    i === 0 || i === all.length - 1 ? shortDay(date) : '';
  const distance: ChartPoint[] = withDistance.map((p, i, all) => {
    const value = Math.round(fromMetres(p.distanceM!, unit) * 100) / 100;
    return {
      label: label(i, all, p.localDate),
      name: formatDay(p.localDate),
      value,
      valueText: `${formatNumber(value, 2)} ${unit}`,
    };
  });
  const paced = withDistance
    .map((p) => ({ p, pace: paceSecondsPerUnit(p.distanceM!, p.durationS ?? 0, unit) }))
    .filter((x): x is { p: (typeof withDistance)[number]; pace: number } => x.pace !== null);
  const pace: ChartPoint[] = paced.map(({ p, pace: s }, i, all) => ({
    label: label(i, all, p.localDate),
    name: formatDay(p.localDate),
    value: Math.round(s),
    valueText: formatPace(Math.round(s), unit),
  }));

  return (
    <>
      <ChipGroup
        label="Cardio: activity"
        scroll
        options={activities.data.map((a) => ({ value: a.id, label: a.name }))}
        selected={[activityId]}
        onToggle={setChosen}
      />
      {distance.length > 0 ? (
        <ChartCard
          title={`${name}: distance`}
          subtitle={`Per session, in ${unit}`}
          kind="line"
          points={distance}
        />
      ) : (
        <Card>
          <Text color="textSecondary">{`No ${name.toLowerCase()} sessions with a distance yet.`}</Text>
        </Card>
      )}
      {pace.length > 0 ? (
        <ChartCard
          title={`${name}: pace`}
          subtitle={`Minutes per ${unit}; lower is faster`}
          kind="line"
          points={pace}
          formatAxis={(v) => formatDuration(Math.round(v))}
        />
      ) : null}
    </>
  );
}

function BodyProgress({ prefs }: { prefs: Preferences }) {
  const weights = useQuery((db) => listMeasurements(db, 'weight'), [], ['body_measurements']);
  const unit = prefs.weightUnit;
  const points: ChartPoint[] = (weights.data ?? []).slice(-SERIES_POINTS).map((m, i, all) => {
    const value = Math.round(fromGrams(m.value, unit) * 10) / 10;
    return {
      label: i === 0 || i === all.length - 1 ? shortDay(m.localDate) : '',
      name: formatDay(m.localDate),
      value,
      valueText: `${formatNumber(value, 1)} ${unit}`,
    };
  });
  return (
    <>
      {points.length > 0 ? (
        <ChartCard title="Body weight" subtitle={`In ${unit}`} kind="line" points={points} />
      ) : null}
      <Button
        label={points.length > 0 ? 'Body measurements' : 'Log body measurements'}
        variant="secondary"
        onPress={() => router.push('/body')}
      />
    </>
  );
}

const useStyles = makeStyles((c) => ({
  card: { gap: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, paddingVertical: spacing.xs },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  tile: { minWidth: '45%', flexGrow: 1, gap: 2 },
  split: { gap: spacing.sm },
  splitRow: { gap: spacing.xs },
  splitText: { flexDirection: 'row' },
  track: { height: 8, borderRadius: radii.pill, backgroundColor: c.surfaceRaised },
  fill: { height: 8, borderRadius: radii.pill, backgroundColor: c.accent },
  statRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
}));
