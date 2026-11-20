import { router } from 'expo-router';
import { Play } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { StyleSheet } from 'react-native';

import { useDb, useQuery } from '@/db';
import { Button, Card, spacing, Text } from '@/design';
import { toLocalDate } from '@/domain/dates';
import { ActiveSessionError } from '@/features/sessions';

import { listScheduled, startScheduled } from './scheduleRepository';

const currentTime = () => Date.now();

/** Home: what is planned for today, each with Start, or marked done. Hidden when nothing is. */
export function TodayCard() {
  const db = useDb();
  const plans = useQuery(
    (d) => {
      const today = toLocalDate(Date.now());
      return listScheduled(d, today, today);
    },
    [],
    ['scheduled_activities', 'sessions'],
  );
  const [error, setError] = useState<string>();
  const starting = useRef(false);
  const items = plans.data ?? [];
  if (items.length === 0) return null;

  const start = async (id: string) => {
    if (starting.current) return;
    starting.current = true;
    setError(undefined);
    try {
      const session = await startScheduled(db, id, currentTime());
      router.push({ pathname: '/session/[id]', params: { id: session.id } });
    } catch (e) {
      setError(
        e instanceof ActiveSessionError
          ? 'Finish or discard the session in progress first.'
          : e instanceof Error
            ? e.message
            : String(e),
      );
    } finally {
      starting.current = false;
    }
  };

  return (
    <Card style={styles.card}>
      <Text variant="heading" accessibilityRole="header">
        Today
      </Text>
      {items.map((item) =>
        item.status === 'completed' ? (
          <Text key={item.id} color="success">{`${item.routineName} · done`}</Text>
        ) : (
          <Button
            key={item.id}
            label={item.routineName}
            accessibilityLabel={`Start ${item.routineName}`}
            icon={Play}
            variant="secondary"
            onPress={() => void start(item.id)}
          />
        ),
      )}
      {error ? <Text color="danger">{error}</Text> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
});
