import { useState } from 'react';
import { View } from 'react-native';

import { useQuery } from '@/db';
import { Card, Chip, makeStyles, radii, SectionHeader, spacing, Text } from '@/design';
import { periodRange, type PeriodKind } from '@/domain/analytics';
import { MUSCLE_LABELS } from '@/domain/catalog';

import { setsPerMuscle, type MuscleSets } from './analyticsRepository';
import { MuscleMap } from './MuscleMap';

const PERIODS: { value: PeriodKind; label: string }[] = [
  { value: 'week', label: 'This week' },
  { value: 'month', label: 'This month' },
  { value: 'year', label: 'This year' },
];

/** Insights: working sets per muscle group for this week, month or year. */
export function MuscleSetsCard({ today, weekStartsOn }: { today: string; weekStartsOn: number }) {
  const styles = useStyles();
  const [period, setPeriod] = useState<PeriodKind>('week');
  const range = periodRange(period, today, weekStartsOn);
  const rows = useQuery(
    (db) => setsPerMuscle(db, range.start, range.end),
    [range.start, range.end],
    ['sessions'],
  );
  const label = PERIODS.find((p) => p.value === period)!.label.toLowerCase();
  return (
    <>
      <SectionHeader title="Sets per muscle group" />
      <Card style={styles.card}>
        <View style={styles.chips}>
          {PERIODS.map((p) => (
            <Chip
              key={p.value}
              label={p.label}
              accessibilityLabel={`Muscle sets: ${p.label}`}
              selected={period === p.value}
              onPress={() => setPeriod(p.value)}
            />
          ))}
        </View>
        {rows.data?.length ? <MuscleMap rows={rows.data} /> : null}
        {rows.data ? <MuscleBars rows={rows.data} empty={`No lifting sets ${label} yet.`} /> : null}
      </Card>
    </>
  );
}

/** One bar per muscle, longest first, each with its set count. */
export function MuscleBars({ rows, empty }: { rows: MuscleSets[]; empty: string }) {
  const styles = useStyles();
  if (rows.length === 0) return <Text color="textSecondary">{empty}</Text>;
  const most = rows[0]!.sets;
  return (
    <View style={styles.bars}>
      {rows.map((r) => (
        <View
          key={r.muscle}
          style={styles.row}
          accessible
          accessibilityLabel={`${MUSCLE_LABELS[r.muscle]}: ${r.sets} ${r.sets === 1 ? 'set' : 'sets'}`}
        >
          <Text style={styles.name} numberOfLines={1}>
            {MUSCLE_LABELS[r.muscle]}
          </Text>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${(r.sets / most) * 100}%` }]} />
          </View>
          <Text variant="heading" style={styles.count}>
            {String(r.sets)}
          </Text>
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  card: { gap: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  bars: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  name: { width: 96 },
  track: { flex: 1, height: 10, borderRadius: radii.pill, backgroundColor: c.surfaceRaised },
  fill: { height: 10, borderRadius: radii.pill, backgroundColor: c.plateBlue },
  count: { width: 32, textAlign: 'right', fontVariant: ['tabular-nums'] },
}));
