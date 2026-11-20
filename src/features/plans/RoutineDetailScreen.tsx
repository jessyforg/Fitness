import { router, useLocalSearchParams } from 'expo-router';
import { Copy, Pencil, Play, Trash2 } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ErrorState, LoadingState } from '@/components';
import { useDb, useQuery } from '@/db';
import { Button, Card, Chip, ConfirmDialog, Screen, spacing, Text } from '@/design';
import { addDays } from '@/domain/dates';
import { getPreferences } from '@/features/profile/preferencesRepository';
import { ActiveSessionError, useToday } from '@/features/sessions';

import { formatTargets, relativeDay } from './format';
import { deleteRoutine, duplicateRoutine, getRoutine } from './routineRepository';
import {
  listScheduled,
  removeScheduled,
  scheduleRoutine,
  startFromRoutine,
} from './scheduleRepository';

const currentTime = () => Date.now();

export default function RoutineDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useDb();
  const routine = useQuery((d) => getRoutine(d, id), [id], ['routines']);
  const todayDate = useToday();
  const upcoming = useQuery(
    async (d) =>
      (await listScheduled(d, todayDate, addDays(todayDate, 60))).filter(
        (s) => s.routineId === id && s.status === 'planned',
      ),
    [id, todayDate],
    ['scheduled_activities'],
  );
  const prefs = useQuery((d) => getPreferences(d), [], ['user_profile']);
  const [planned, setPlanned] = useState<string>();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string>();
  const busy = useRef(false);

  if (routine.error) return <ErrorState message={routine.error.message} />;
  if (routine.loading) return <LoadingState />;
  const r = routine.data;
  if (!r) return <ErrorState message="This routine no longer exists." />;
  const units = {
    weight: prefs.data?.weightUnit ?? 'kg',
    distance: prefs.data?.distanceUnit ?? 'km',
  };
  const days = Array.from({ length: 14 }, (_, i) => addDays(todayDate, i));

  const run = async (action: () => Promise<void>) => {
    if (busy.current) return;
    busy.current = true;
    setError(undefined);
    try {
      await action();
    } catch (e) {
      if (e instanceof ActiveSessionError) setActiveId(e.activeSessionId);
      else setError(e instanceof Error ? e.message : String(e));
    } finally {
      busy.current = false;
    }
  };

  return (
    <Screen bottomSafeArea>
      <View style={styles.section}>
        <Text variant="title" accessibilityRole="header">
          {r.name}
        </Text>
        <Text color="textSecondary">{r.activityName}</Text>
        {r.description ? <Text>{r.description}</Text> : null}
      </View>

      <Card style={styles.section}>
        {r.items.length === 0 ? (
          <Text color="textSecondary">No exercises yet.</Text>
        ) : (
          r.items.map((item) => (
            <View key={item.id} style={styles.item}>
              <Text style={styles.flex}>{item.exerciseName ?? item.notes ?? 'Target'}</Text>
              <Text color="textSecondary">{formatTargets(item, units)}</Text>
            </View>
          ))
        )}
      </Card>

      <Button
        label="Start now"
        icon={Play}
        onPress={() =>
          void run(async () => {
            const session = await startFromRoutine(db, r.id, { now: currentTime() });
            router.push({ pathname: '/session/[id]', params: { id: session.id } });
          })
        }
      />

      <Card style={styles.section}>
        <Text variant="heading" accessibilityRole="header">
          Plan it
        </Text>
        <View style={styles.chips}>
          {days.map((date) => {
            const label = relativeDay(date, todayDate);
            return (
              <Chip
                key={date}
                label={label}
                accessibilityLabel={`Schedule: ${label}`}
                onPress={() =>
                  void run(async () => {
                    await scheduleRoutine(db, r.id, date);
                    const when =
                      date === todayDate || label === 'Tomorrow' ? label.toLowerCase() : label;
                    setPlanned(`Planned for ${when}`);
                  })
                }
              />
            );
          })}
        </View>
        {planned ? <Text color="success">{planned}</Text> : null}
        {(upcoming.data ?? []).map((plan) => {
          const label = relativeDay(plan.localDate, todayDate);
          return (
            <View key={plan.id} style={styles.item}>
              <Text style={styles.flex}>{label}</Text>
              <Button
                label="Remove"
                accessibilityLabel={`Remove plan for ${label}`}
                variant="ghost"
                onPress={() => void run(() => removeScheduled(db, plan.id))}
              />
            </View>
          );
        })}
      </Card>

      {error ? <Text color="danger">{error}</Text> : null}

      <View style={styles.actions}>
        {!r.isBuiltin ? (
          <Button
            label="Edit"
            icon={Pencil}
            variant="secondary"
            onPress={() => router.push({ pathname: '/routine/edit', params: { id: r.id } })}
          />
        ) : null}
        <Button
          label="Duplicate"
          icon={Copy}
          variant="secondary"
          onPress={() =>
            void run(async () => {
              const copy = await duplicateRoutine(db, r.id, currentTime());
              router.push({ pathname: '/routine/[id]', params: { id: copy } });
            })
          }
        />
        {!r.isBuiltin ? (
          <Button
            label="Delete"
            icon={Trash2}
            variant="ghost"
            onPress={() => setConfirmDelete(true)}
          />
        ) : null}
      </View>

      <ConfirmDialog
        visible={confirmDelete}
        title="Delete this routine?"
        message="Planned days for it are removed. Sessions you did with it stay in your history."
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          setConfirmDelete(false);
          void run(async () => {
            await deleteRoutine(db, r.id, currentTime());
            router.back();
          });
        }}
        onCancel={() => setConfirmDelete(false)}
      />
      <ConfirmDialog
        visible={activeId !== null}
        title="A session is in progress"
        message="Finish or discard it before starting another."
        confirmLabel="Resume it"
        onConfirm={() => {
          const sessionId = activeId;
          setActiveId(null);
          if (sessionId) router.push({ pathname: '/session/[id]', params: { id: sessionId } });
        }}
        onCancel={() => setActiveId(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  item: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  flex: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, paddingVertical: spacing.xs },
  actions: { gap: spacing.sm },
});
