import { useLocalSearchParams } from 'expo-router';
import { SearchX } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { EmptyState, ErrorState, LoadingState } from '@/components';
import { useQuery } from '@/db';
import { Screen, spacing, Text } from '@/design';
import { elapsedSeconds, formatDuration } from '@/domain/workout';

import { getSessionDetail } from './sessionDetailRepository';
import { SessionActions } from './SessionActions';
import { SessionSummary } from './SessionSummary';
import { Tracker } from './trackers';
import { useNow } from './useNow';

/** One session: the tracker for its activity while in progress, a summary once finished. */
export default function SessionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const detail = useQuery((db) => getSessionDetail(db, id), [id], ['sessions']);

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

  return (
    <Screen bottomSafeArea>
      <View style={styles.header}>
        <Text variant="title" accessibilityRole="header">
          {session.title}
        </Text>
        {session.status === 'in_progress' ? <Elapsed startedAt={session.startedAt} /> : null}
      </View>
      {session.status === 'in_progress' ? (
        <>
          <Tracker session={session} />
          <SessionActions sessionId={session.id} />
        </>
      ) : (
        <SessionSummary session={session} />
      )}
    </Screen>
  );
}

function Elapsed({ startedAt }: { startedAt: number }) {
  const now = useNow();
  const elapsed = formatDuration(elapsedSeconds(startedAt, now));
  return (
    <Text variant="numeric" accessibilityLabel={`Elapsed time ${elapsed}`}>
      {elapsed}
    </Text>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.xs },
});
