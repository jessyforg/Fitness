import { router } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';

import { useQuery } from '@/db';
import { View } from 'react-native';

import { iconSize, ListRow, makeStyles, radii, TRACKING_TONE, useColors } from '@/design';
import { formatDay } from '@/domain/dates';
import {
  formatNumber,
  formatWeight,
  fromMetres,
  type DistanceUnit,
  type WeightUnit,
} from '@/domain/units';
import { formatDuration } from '@/domain/workout';
import { getPreferences } from '@/features/profile/preferencesRepository';
import { useToday } from '@/features/sessions';

import type { HistoryEntry } from './historyRepository';

export type RowContext = { today: string; weightUnit: WeightUnit; distanceUnit: DistanceUnit };

/** Today and the unit preferences, read once by a list rather than by every row. */
export function useRowContext(): RowContext {
  const today = useToday();
  const prefs = useQuery((d) => getPreferences(d), [], ['user_profile']);
  return {
    today,
    weightUnit: prefs.data?.weightUnit ?? 'kg',
    distanceUnit: prefs.data?.distanceUnit ?? 'km',
  };
}

/** One finished session: date and what it contained; opens the session. */
export function HistoryRow({ entry, context }: { entry: HistoryEntry; context: RowContext }) {
  const colors = useColors();
  const styles = useStyles();
  const { today, weightUnit, distanceUnit } = context;

  const parts = [formatDay(entry.localDate, today)];
  if (entry.durationS) parts.push(formatDuration(entry.durationS));
  if (entry.distanceM) {
    parts.push(`${formatNumber(fromMetres(entry.distanceM, distanceUnit), 2)} ${distanceUnit}`);
  }
  if (entry.completedSets > 0) {
    parts.push(`${entry.completedSets} ${entry.completedSets === 1 ? 'set' : 'sets'}`);
  }
  if (entry.volumeG > 0) parts.push(formatWeight(entry.volumeG, weightUnit, 0));
  if (entry.recordCount > 0) {
    parts.push(`${entry.recordCount} ${entry.recordCount === 1 ? 'record' : 'records'}`);
  }

  return (
    <ListRow
      title={entry.title}
      subtitle={parts.join(' · ')}
      left={
        <View
          style={[styles.tone, { backgroundColor: colors[TRACKING_TONE[entry.trackingMode]] }]}
        />
      }
      right={<ChevronRight size={iconSize.md} color={colors.textMuted} />}
      onPress={() => router.push({ pathname: '/session/[id]', params: { id: entry.id } })}
    />
  );
}

const useStyles = makeStyles(() => ({
  /** A short plate-coloured bar: what kind of session this was. */
  tone: { width: 4, alignSelf: 'stretch', marginVertical: 6, borderRadius: radii.pill },
}));
