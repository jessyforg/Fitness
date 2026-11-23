import { useLocalSearchParams } from 'expo-router';
import { SearchX, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { EmptyState, ErrorState, LoadingState } from '@/components';
import { useQuery } from '@/db';
import { Screen, spacing, Text } from '@/design';
import { formatDay } from '@/domain/dates';
import { elapsedSeconds, formatDuration } from '@/domain/workout';

import { CompletedSessionActions } from './CompletedSessionActions';
import { getSessionDetail } from './sessionDetailRepository';
import { SessionActions } from './SessionActions';
import { SessionRecords } from './SessionRecords';
import { SessionSummary } from './SessionSummary';
import { SessionEditor, Tracker } from './trackers';
import { useNow } from './useNow';

/**
 * One session: the tracker for its activity while in progress; once finished, a summary with
 * its records, which can be edited (reusing the trackers) or deleted from history.
 */
export default function SessionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const detail = useQuery((db) => getSessionDetail(db, id), [id], ['sessions']);
  const [editing, setEditing] = useState(false);

  if (detail.error) return <ErrorState message={detail.error.message} />;
  if (detail.loading) return <LoadingState />;
  const session = detail.data;
  if (!session) {
    return (
      <Screen bottomSafeArea>
        <EmptyState icon={SearchX} title="Session not found" message="It may have been removed." />
      </Screen>
    );
  }
  if (session.status === 'discarded') {
    return (
      <Screen bottomSafeArea>
        <EmptyState
          icon={Trash2}
          title="Session deleted"
          message="It is no longer in your history or statistics."
        />
      </Screen>
    );
  }

  return (
    <Screen bottomSafeArea>
      <View style={styles.header}>
        <Text variant="display" accessibilityRole="header">
          {session.title}
        </Text>
        {session.status === 'in_progress' ? (
          <Elapsed startedAt={session.startedAt} />
        ) : (
          <Text color="textSecondary">{formatDay(session.localDate)}</Text>
        )}
      </View>
      {session.status === 'in_progress' ? (
        <>
          <Tracker session={session} />
          <SessionActions sessionId={session.id} />
        </>
      ) : (
        <>
          {editing ? (
            <SessionEditor session={session} />
          ) : (
            <>
              <SessionSummary session={session} />
              <SessionRecords sessionId={session.id} />
            </>
          )}
          <CompletedSessionActions
            sessionId={session.id}
            editing={editing}
            onEditingChange={setEditing}
          />
        </>
      )}
    </Screen>
  );
}

function Elapsed({ startedAt }: { startedAt: number }) {
  const now = useNow();
  const elapsed = formatDuration(elapsedSeconds(startedAt, now));
  return (
    <Text variant="stat" color="accent" accessibilityLabel={`Elapsed time ${elapsed}`}>
      {elapsed}
    </Text>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.xs },
});
