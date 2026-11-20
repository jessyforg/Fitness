import { router } from 'expo-router';
import { History, SearchX } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ChipGroup, EmptyState, ErrorState } from '@/components';
import { useQuery } from '@/db';
import { Button, Card, Chip, Screen, spacing, TextField } from '@/design';

import { HistoryCalendar } from './HistoryCalendar';
import { historyCategories, listHistory } from './historyRepository';
import { HistoryRow, useRowContext } from './HistoryRow';
import { ProgressView } from './ProgressView';

const PAGE = 20;

/** Insights: progress analytics, and every finished session as a searchable list or a calendar. */
export default function InsightsScreen() {
  const [view, setView] = useState<'progress' | 'list' | 'calendar'>('progress');
  const anySessions = useQuery((db) => listHistory(db, { limit: 1 }), [], ['sessions']);

  if (anySessions.error) return <ErrorState message={anySessions.error.message} />;

  return (
    <Screen title="Insights">
      {anySessions.data?.length === 0 ? (
        <EmptyState
          icon={History}
          title="No history yet"
          message="Finished sessions appear here, with your records."
          action={{ label: 'Start a session', onPress: () => router.push('/track') }}
        />
      ) : anySessions.data ? (
        <>
          <View style={styles.tabs}>
            <Chip
              label="Progress"
              selected={view === 'progress'}
              onPress={() => setView('progress')}
            />
            <Chip label="History" selected={view === 'list'} onPress={() => setView('list')} />
            <Chip
              label="Calendar"
              selected={view === 'calendar'}
              onPress={() => setView('calendar')}
            />
          </View>
          {view === 'progress' ? <ProgressView /> : null}
          {view === 'list' ? <HistoryList /> : null}
          {view === 'calendar' ? <HistoryCalendar /> : null}
        </>
      ) : null}
    </Screen>
  );
}

function HistoryList() {
  const [query, setQuery] = useState('');
  const [categoryId, setCategoryId] = useState<string>();
  const [limit, setLimit] = useState(PAGE);
  const context = useRowContext();
  const categories = useQuery((db) => historyCategories(db), [], ['sessions']);
  const entries = useQuery(
    (db) => listHistory(db, { query, categoryId, limit }),
    [query, categoryId, limit],
    ['sessions'],
  );

  const clear = () => {
    setQuery('');
    setCategoryId(undefined);
  };

  return (
    <>
      <TextField
        label="Search history"
        labelHidden
        placeholder="Search by title or notes"
        value={query}
        onChangeText={(text) => {
          setQuery(text);
          setLimit(PAGE);
        }}
      />
      {(categories.data?.length ?? 0) > 1 ? (
        <ChipGroup
          label="Category"
          scroll
          options={(categories.data ?? []).map((c) => ({ value: c.id, label: c.name }))}
          selected={categoryId ? [categoryId] : []}
          onToggle={(v) => {
            setCategoryId(categoryId === v ? undefined : v);
            setLimit(PAGE);
          }}
        />
      ) : null}
      {entries.error ? <ErrorState message={entries.error.message} /> : null}
      {entries.data?.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="No sessions match"
          message="Try a different search or clear the filter."
          action={{ label: 'Clear', onPress: clear }}
        />
      ) : null}
      {entries.data && entries.data.length > 0 ? (
        <Card>
          {entries.data.map((entry) => (
            <HistoryRow key={entry.id} entry={entry} context={context} />
          ))}
        </Card>
      ) : null}
      {entries.data?.length === limit ? (
        <Button label="Show more" variant="secondary" onPress={() => setLimit(limit + PAGE)} />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', gap: spacing.sm, paddingVertical: spacing.xs },
});
