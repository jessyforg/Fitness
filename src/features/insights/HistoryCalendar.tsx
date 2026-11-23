import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { ErrorState } from '@/components';
import { useQuery } from '@/db';
import { Card, IconButton, makeStyles, touchTarget, radii, spacing, Text } from '@/design';
import { formatDay, MONTH_NAMES, monthGrid, shiftMonth } from '@/domain/dates';
import { useToday } from '@/features/sessions';

import { historyMonth, listHistory } from './historyRepository';
import { HistoryRow, useRowContext } from './HistoryRow';

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/** A month of finished sessions: days with a session are marked; choosing one lists them. */
export function HistoryCalendar() {
  const styles = useStyles();
  const today = useToday();
  const [shown, setShown] = useState(() => ({
    year: Number(today.slice(0, 4)),
    month: Number(today.slice(5, 7)),
  }));
  const [selected, setSelected] = useState<string>();
  const month = useQuery(
    (db) => historyMonth(db, shown.year, shown.month),
    [shown.year, shown.month],
    ['sessions'],
  );
  const counts = new Map((month.data ?? []).map((d) => [d.localDate, d.sessions.length]));
  const label = `${MONTH_NAMES[shown.month - 1]} ${shown.year}`;

  const go = (delta: number) => {
    setShown(shiftMonth(shown.year, shown.month, delta));
    setSelected(undefined);
  };

  return (
    <>
      <Card style={styles.card}>
        <View style={styles.header}>
          <IconButton
            icon={ChevronLeft}
            color="accent"
            accessibilityLabel="Previous month"
            onPress={() => go(-1)}
          />
          <Text variant="heading" accessibilityRole="header" style={styles.month}>
            {label}
          </Text>
          <IconButton
            icon={ChevronRight}
            color="accent"
            accessibilityLabel="Next month"
            onPress={() => go(1)}
          />
        </View>
        <View style={styles.week}>
          {WEEKDAYS.map((d, i) => (
            <Text key={i} variant="caption" color="textMuted" style={styles.weekday}>
              {d}
            </Text>
          ))}
        </View>
        {monthGrid(shown.year, shown.month).map((week, w) => (
          <View key={w} style={styles.week}>
            {week.map((date, i) =>
              date ? (
                <Day
                  key={date}
                  date={date}
                  count={counts.get(date) ?? 0}
                  today={date === today}
                  selected={date === selected}
                  onPress={() => setSelected(date === selected ? undefined : date)}
                />
              ) : (
                <View key={`empty-${i}`} style={styles.cell} />
              ),
            )}
          </View>
        ))}
        {month.error ? <ErrorState message={month.error.message} /> : null}
        {month.data?.length === 0 ? (
          <Text color="textSecondary">{`No sessions in ${label}.`}</Text>
        ) : null}
      </Card>
      {selected ? <DaySessions date={selected} /> : null}
    </>
  );
}

function Day({
  date,
  count,
  today,
  selected,
  onPress,
}: {
  date: string;
  count: number;
  today: boolean;
  selected: boolean;
  onPress: () => void;
}) {
  const styles = useStyles();
  const spoken = `${formatDay(date)}, ${count === 0 ? 'no sessions' : count === 1 ? '1 session' : `${count} sessions`}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spoken}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.cell, styles.day, today && styles.today, selected && styles.selected]}
    >
      <Text variant="label" color={selected ? 'onAccent' : 'textPrimary'}>
        {String(Number(date.slice(8)))}
      </Text>
      <View style={[styles.dot, count > 0 && (selected ? styles.dotOnAccent : styles.dotOn)]} />
    </Pressable>
  );
}

function DaySessions({ date }: { date: string }) {
  const context = useRowContext();
  const { today } = context;
  const entries = useQuery(
    (db) => listHistory(db, { localDate: date, limit: 50 }),
    [date],
    ['sessions'],
  );
  return (
    <Card>
      <Text variant="heading" accessibilityRole="header">
        {formatDay(date, today)}
      </Text>
      {entries.data?.length === 0 ? <Text color="textSecondary">No sessions this day.</Text> : null}
      {(entries.data ?? []).map((entry) => (
        <HistoryRow key={entry.id} entry={entry} context={context} />
      ))}
    </Card>
  );
}

const useStyles = makeStyles((c) => ({
  card: { gap: spacing.xs },
  header: { flexDirection: 'row', alignItems: 'center' },
  month: { flex: 1, textAlign: 'center' },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center' },
  cell: { flex: 1, minHeight: touchTarget },
  day: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.sm,
    gap: 2,
  },
  today: { borderWidth: 1, borderColor: c.border },
  selected: { backgroundColor: c.accent },
  dot: { width: 6, height: 6, borderRadius: radii.pill },
  dotOn: { backgroundColor: c.accent },
  dotOnAccent: { backgroundColor: c.onAccent },
}));
