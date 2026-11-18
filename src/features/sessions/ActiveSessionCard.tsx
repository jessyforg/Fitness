import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useDb, useQuery } from '@/db';
import { Button, Card, ConfirmDialog, spacing, Text } from '@/design';
import { elapsedSeconds, formatDuration } from '@/domain/workout';

import { discardSession, finishSession, getActiveSession } from './sessionRepository';
import { useNow } from './useNow';

/** Home: an unfinished session (e.g. after the app was closed) can be resumed, finished or discarded. */
export function ActiveSessionCard() {
  const active = useQuery((db) => getActiveSession(db), [], ['sessions']);
  const session = active.data;
  if (!session) return null;
  return <SessionCard id={session.id} title={session.title} startedAt={session.startedAt} />;
}

function SessionCard({ id, title, startedAt }: { id: string; title: string; startedAt: number }) {
  const db = useDb();
  const now = useNow();
  const [confirm, setConfirm] = useState<'finish' | 'discard' | null>(null);
  const [error, setError] = useState<string>();

  const run = async (action: () => Promise<unknown>) => {
    setConfirm(null);
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <Card style={styles.card}>
      <Text variant="heading" accessibilityRole="header">
        Unfinished session
      </Text>
      <Text color="textSecondary">
        {`${title} · started ${formatDuration(elapsedSeconds(startedAt, now))} ago`}
      </Text>
      <Button
        label="Resume"
        onPress={() => router.push({ pathname: '/session/[id]', params: { id } })}
      />
      <View style={styles.row}>
        <View style={styles.flex}>
          <Button label="Finish" variant="secondary" onPress={() => setConfirm('finish')} />
        </View>
        <View style={styles.flex}>
          <Button label="Discard" variant="ghost" onPress={() => setConfirm('discard')} />
        </View>
      </View>
      {error ? <Text color="danger">{error}</Text> : null}
      <ConfirmDialog
        visible={confirm === 'finish'}
        title="Finish this session?"
        message="It will be saved to your history with what you have logged so far."
        confirmLabel="Finish session"
        onConfirm={() => run(() => finishSession(db, id, Date.now()))}
        onCancel={() => setConfirm(null)}
      />
      <ConfirmDialog
        visible={confirm === 'discard'}
        title="Discard this session?"
        message="It will not appear in your history or statistics."
        confirmLabel="Discard session"
        destructive
        onConfirm={() => run(() => discardSession(db, id, Date.now()))}
        onCancel={() => setConfirm(null)}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  flex: { flexGrow: 1, flexBasis: 120 },
});
