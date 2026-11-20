import { router } from 'expo-router';
import { Plus, Target } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { EmptyState, ErrorState } from '@/components';
import { useDb, useQuery } from '@/db';
import { Button, Card, ListRow, Screen, spacing, Text, touchTarget } from '@/design';
import { getPreferences } from '@/features/profile/preferencesRepository';
import { useToday } from '@/features/sessions';

import { goalTitle } from './format';
import { goalSpoken, GoalProgressRow } from './GoalCard';
import { activeGoalProgress, listGoals, setGoalArchived } from './goalRepository';

/** Read the clock only in event handlers (React Compiler treats Date.now as impure). */
const currentTime = () => Date.now();

const TABLES = ['goals', 'sessions', 'body_measurements', 'user_profile'];

export default function GoalsScreen() {
  const db = useDb();
  const today = useToday();
  const goals = useQuery((d) => activeGoalProgress(d, today), [today], TABLES);
  const prefs = useQuery((d) => getPreferences(d), [], ['user_profile']);
  const [showArchived, setShowArchived] = useState(false);
  const archived = useQuery((d) => listGoals(d, true), [], ['goals']);
  const units = {
    weight: prefs.data?.weightUnit ?? 'kg',
    distance: prefs.data?.distanceUnit ?? 'km',
  } as const;

  if (goals.error) return <ErrorState message={goals.error.message} />;

  return (
    <Screen bottomSafeArea>
      <Button
        label="New goal"
        icon={Plus}
        onPress={() => router.push({ pathname: '/goals/edit', params: {} })}
      />
      {goals.data?.length === 0 ? (
        <EmptyState
          icon={Target}
          title="No goals yet"
          message="Set a measurable goal, such as four sessions a week or a 5 km run. Progress comes from what you log."
        />
      ) : null}
      {goals.data && goals.data.length > 0 ? (
        <Card>
          {goals.data.map((entry) => (
            <Pressable
              key={entry.goal.id}
              style={styles.goal}
              accessibilityRole="button"
              accessibilityLabel={goalSpoken({ entry, units })}
              accessibilityHint="Edit or archive this goal"
              onPress={() =>
                router.push({ pathname: '/goals/edit', params: { id: entry.goal.id } })
              }
            >
              <GoalProgressRow entry={entry} units={units} today={today} inButton />
            </Pressable>
          ))}
        </Card>
      ) : null}
      {archived.data && archived.data.length > 0 ? (
        <>
          <Button
            label={
              showArchived ? 'Hide archived goals' : `Archived goals (${archived.data.length})`
            }
            variant="ghost"
            onPress={() => setShowArchived(!showArchived)}
          />
          {showArchived ? (
            <Card style={styles.card}>
              {archived.data.map((goal) => (
                <ListRow
                  key={goal.id}
                  title={goalTitle(goal, units)}
                  right={
                    <Button
                      label="Restore"
                      variant="ghost"
                      accessibilityLabel={`Restore ${goalTitle(goal, units)}`}
                      onPress={() => void setGoalArchived(db, goal.id, false, currentTime())}
                    />
                  }
                />
              ))}
            </Card>
          ) : null}
        </>
      ) : null}
      <Text variant="caption" color="textMuted">
        Progress is calculated from your finished sessions and measurements, so editing or deleting
        a session updates it.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.xs },
  goal: { minHeight: touchTarget },
});
