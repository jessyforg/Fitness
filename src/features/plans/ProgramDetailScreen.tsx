import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ErrorState, LoadingState } from '@/components';
import { useDb, useQuery } from '@/db';
import { Button, Card, ConfirmDialog, Screen, spacing, Text } from '@/design';
import { addDays, nextMonday } from '@/domain/dates';
import { getPreferences } from '@/features/profile/preferencesRepository';
import { useToday } from '@/features/sessions';

import { formatTargets } from './format';
import {
  ActiveProgramError,
  AlreadyFollowingError,
  adoptProgram,
  getProgram,
} from './programRepository';

const currentTime = () => Date.now();
const EQUIPMENT_LABEL = { none: 'No equipment', minimal: 'Minimal equipment', gym: 'Gym' };

export default function ProgramDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useDb();
  const program = useQuery((d) => getProgram(d, id), [id], ['programs']);
  const todayDate = useToday();
  const prefs = useQuery((d) => getPreferences(d), [], ['user_profile']);
  const [choosing, setChoosing] = useState(false);
  const [replaceStart, setReplaceStart] = useState<string | null>(null);
  const [error, setError] = useState<string>();

  if (program.error) return <ErrorState message={program.error.message} />;
  if (!program.data) return <LoadingState />;
  const p = program.data;
  const units = {
    weight: prefs.data?.weightUnit ?? 'kg',
    distance: prefs.data?.distanceUnit ?? 'km',
  };

  const adopt = async (startDate: string, replace = false) => {
    setError(undefined);
    try {
      await adoptProgram(db, p.id, startDate, currentTime(), {
        replaceActive: replace,
        today: todayDate,
      });
      router.replace('/plans');
    } catch (e) {
      if (e instanceof ActiveProgramError) setReplaceStart(startDate);
      else if (e instanceof AlreadyFollowingError) setError(e.message);
      else setError(e instanceof Error ? e.message : String(e));
    }
  };

  const starts: [string, string][] = [
    ['Today', todayDate],
    ['Tomorrow', addDays(todayDate, 1)],
    ['Next Monday', nextMonday(todayDate)],
  ];
  const weeks = [...new Set(p.days.map((d) => d.weekNo))];
  const repeats = weeks.length === 1 && p.durationWeeks > 1;

  return (
    <Screen bottomSafeArea>
      <View style={styles.section}>
        <Text variant="title" accessibilityRole="header">
          {p.name}
        </Text>
        <Text color="textSecondary">
          {`${p.daysPerWeek} days a week · ${p.durationWeeks} weeks · ${EQUIPMENT_LABEL[p.equipment]}`}
        </Text>
        <Text>{p.description}</Text>
        <Text color="textSecondary">{`Who it is for: ${p.targetAudience}`}</Text>
      </View>

      {p.isBuiltin ? (
        choosing ? (
          <Card style={styles.section}>
            <Text variant="heading">When do you want to start?</Text>
            {starts.map(([label, date]) => (
              <Button
                key={label}
                label={label}
                accessibilityLabel={`Start: ${label}`}
                variant="secondary"
                onPress={() => void adopt(date)}
              />
            ))}
          </Card>
        ) : (
          <Button label="Start this program" onPress={() => setChoosing(true)} />
        )
      ) : null}
      {error ? <Text color="danger">{error}</Text> : null}

      <Card style={styles.section}>
        <Text variant="heading" accessibilityRole="header">
          {repeats ? 'Each week' : 'Schedule'}
        </Text>
        {p.days.map((d) => (
          <Text key={d.id} color="textSecondary">
            {`${weeks.length > 1 ? `Week ${d.weekNo}, ` : ''}Day ${d.dayNo} · ${d.routineName}`}
          </Text>
        ))}
        <Text variant="caption" color="textMuted">
          Day 1 is the day you start.
        </Text>
      </Card>

      {p.routines.map((r) => (
        <Card key={r.id} style={styles.section}>
          <Text variant="heading" accessibilityRole="header">
            {r.name}
          </Text>
          {r.description ? <Text color="textSecondary">{r.description}</Text> : null}
          {r.items.map((item) => (
            <View key={item.id} style={styles.item}>
              <Text style={styles.flex}>{item.exerciseName ?? item.notes ?? r.activityName}</Text>
              <Text color="textSecondary">{formatTargets(item, units)}</Text>
            </View>
          ))}
        </Card>
      ))}

      <ConfirmDialog
        visible={replaceStart !== null}
        title="Replace your current program?"
        message="Your current program stops: its planned sessions from today are removed, and sessions you have done are kept."
        confirmLabel="Replace"
        onConfirm={() => {
          const start = replaceStart;
          setReplaceStart(null);
          if (start) void adopt(start, true);
        }}
        onCancel={() => setReplaceStart(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  item: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  flex: { flex: 1 },
});
