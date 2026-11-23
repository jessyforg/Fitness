import { router } from 'expo-router';
import { ChevronRight, CirclePlay } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { useQuery } from '@/db';
import {
  iconSize,
  makeStyles,
  touchTarget,
  spacing,
  stateOpacity,
  useColors,
  Text,
} from '@/design';
import { elapsedSeconds, formatDuration } from '@/domain/workout';

import { getActiveSession } from './sessionRepository';
import { useNow } from './useNow';

/** Shown above the tab bar while a session is in progress: one tap back to the workout. */
export function ActiveSessionBar() {
  const active = useQuery((db) => getActiveSession(db), [], ['sessions']);
  const session = active.data;
  if (!session) return null;
  return <Bar id={session.id} title={session.title} startedAt={session.startedAt} />;
}

function Bar({ id, title, startedAt }: { id: string; title: string; startedAt: number }) {
  const styles = useStyles();
  const colors = useColors();
  const now = useNow();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Open session in progress: ${title}`}
      onPress={() => router.push({ pathname: '/session/[id]', params: { id } })}
      style={({ pressed }) => [styles.bar, pressed && styles.pressed]}
    >
      <CirclePlay size={iconSize.md} color={colors.onAccent} />
      <View style={styles.text}>
        <Text variant="label" color="onAccent" numberOfLines={1}>
          {title}
        </Text>
      </View>
      <Text variant="label" color="onAccent" style={styles.time}>
        {formatDuration(elapsedSeconds(startedAt, now))}
      </Text>
      <ChevronRight size={iconSize.md} color={colors.onAccent} />
    </Pressable>
  );
}

const useStyles = makeStyles((c) => ({
  bar: {
    minHeight: touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    backgroundColor: c.accent,
  },
  pressed: { opacity: stateOpacity.pressed },
  text: { flex: 1 },
  time: { fontVariant: ['tabular-nums'] },
}));
