import { router } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { View } from 'react-native';

import { ErrorState, LoadingState } from '@/components';
import { useDb, useQuery } from '@/db';
import {
  Button,
  Card,
  Chip,
  ConfirmDialog,
  makeStyles,
  radii,
  Screen,
  spacing,
  Text,
  TRACKING_TONE,
  useColors,
} from '@/design';
import { LibraryEntryCard, listActivityTypes, listCategories } from '@/features/catalog';
import { ActiveSessionError, startSession } from '@/features/sessions';

/** Read the clock only in event handlers (React Compiler treats Date.now as impure). */
const currentTime = () => Date.now();

/** Track: one tap on an activity starts a session for it. */
export default function TrackScreen() {
  const styles = useStyles();
  const colors = useColors();
  const db = useDb();
  const data = useQuery(
    async (d) => ({ categories: await listCategories(d), types: await listActivityTypes(d) }),
    [],
    ['activity_types', 'activity_categories'],
  );
  const [activeId, setActiveId] = useState<string | null>(null);
  const [error, setError] = useState<string>();
  // A ref, not state: two taps in the same frame must not both start a session.
  const starting = useRef(false);

  const start = async (activityTypeId: string) => {
    if (starting.current) return;
    starting.current = true;
    setError(undefined);
    try {
      const session = await startSession(db, { activityTypeId, now: currentTime() });
      router.push({ pathname: '/session/[id]', params: { id: session.id } });
    } catch (e) {
      if (e instanceof ActiveSessionError) setActiveId(e.activeSessionId);
      else setError(e instanceof Error ? e.message : String(e));
    } finally {
      starting.current = false;
    }
  };

  if (data.error) return <ErrorState message={data.error.message} />;
  if (!data.data) return <LoadingState />;
  const { categories, types } = data.data;

  return (
    <Screen title="Track">
      <Text color="textSecondary">Choose an activity to start.</Text>
      {error ? <Text color="danger">{error}</Text> : null}
      {categories.map((category) => {
        const own = types.filter((t) => t.categoryId === category.id);
        if (own.length === 0) return null;
        return (
          <Card key={category.id} style={styles.card}>
            <View style={styles.heading}>
              <View
                style={[
                  styles.tone,
                  { backgroundColor: colors[TRACKING_TONE[category.trackingMode]] },
                ]}
              />
              <Text variant="title" accessibilityRole="header">
                {category.name}
              </Text>
            </View>
            <View style={styles.chips}>
              {own.map((type) => (
                <Chip
                  key={type.id}
                  label={type.name}
                  accessibilityLabel={`Start ${type.name}`}
                  onPress={() => void start(type.id)}
                />
              ))}
            </View>
          </Card>
        );
      })}
      <Button
        label="Add an activity"
        icon={Plus}
        variant="secondary"
        onPress={() => router.push('/activity/new')}
      />
      <LibraryEntryCard />
      <ConfirmDialog
        visible={activeId !== null}
        title="A session is in progress"
        message="Finish or discard it before starting another."
        confirmLabel="Resume it"
        onConfirm={() => {
          const id = activeId;
          setActiveId(null);
          if (id) router.push({ pathname: '/session/[id]', params: { id } });
        }}
        onCancel={() => setActiveId(null)}
      />
    </Screen>
  );
}

const useStyles = makeStyles(() => ({
  card: { gap: spacing.sm },
  heading: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  /** The category's plate colour, as on its history rows. */
  tone: { width: 12, height: 12, borderRadius: radii.pill },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, paddingVertical: spacing.xs },
}));
