import { router } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';

import { useQuery } from '@/db';
import { colors, ListRow } from '@/design';
import { formatDay } from '@/domain/dates';
import { formatNumber, formatWeight, fromMetres } from '@/domain/units';
import { formatDuration } from '@/domain/workout';
import { getPreferences } from '@/features/profile/preferencesRepository';
import { useToday } from '@/features/sessions';

import type { HistoryEntry } from './historyRepository';

/** One finished session: date and what it contained; opens the session. */
export function HistoryRow({ entry }: { entry: HistoryEntry }) {
  const today = useToday();
  const prefs = useQuery((d) => getPreferences(d), [], ['user_profile']);
  const weightUnit = prefs.data?.weightUnit ?? 'kg';
  const distanceUnit = prefs.data?.distanceUnit ?? 'km';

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
      right={<ChevronRight size={20} color={colors.textMuted} />}
      onPress={() => router.push({ pathname: '/session/[id]', params: { id: entry.id } })}
    />
  );
}
