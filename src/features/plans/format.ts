import { addDays, weekday } from '@/domain/dates';
import {
  formatNumber,
  formatWeight,
  fromMetres,
  type DistanceUnit,
  type WeightUnit,
} from '@/domain/units';
import { formatDuration } from '@/domain/workout';

import type { RoutineItem } from './types';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Mon 30 Nov" — fixed English names so it reads the same on every device. */
export function formatDay(localDate: string): string {
  const [, month, day] = localDate.split('-').map(Number) as [number, number, number];
  return `${DAYS[weekday(localDate)]} ${day} ${MONTHS[month - 1]}`;
}

/** "Today", "Tomorrow" or "Mon 30 Nov". */
export function relativeDay(localDate: string, today: string): string {
  if (localDate === today) return 'Today';
  if (localDate === addDays(today, 1)) return 'Tomorrow';
  return formatDay(localDate);
}

/** "3 × 8–12", "3 × 5", "3 × 30 s", "25 min", "5 km", with " · 60 kg" when a weight is set. */
export function formatTargets(
  item: RoutineItem,
  units: { weight: WeightUnit; distance: DistanceUnit },
): string {
  const parts: string[] = [];
  if (item.targetSets !== null) {
    if (item.targetRepsMin !== null) {
      const reps =
        item.targetRepsMax !== null && item.targetRepsMax !== item.targetRepsMin
          ? `${item.targetRepsMin}–${item.targetRepsMax}`
          : String(item.targetRepsMin);
      parts.push(`${item.targetSets} × ${reps}`);
    } else if (item.targetHoldS !== null) {
      parts.push(`${item.targetSets} × ${item.targetHoldS} s`);
    } else {
      parts.push(`${item.targetSets} sets`);
    }
  }
  if (item.targetWeightG !== null) parts.push(formatWeight(item.targetWeightG, units.weight));
  if (item.targetDurationS !== null) {
    parts.push(
      item.targetDurationS % 60 === 0
        ? `${item.targetDurationS / 60} min`
        : formatDuration(item.targetDurationS),
    );
  }
  if (item.targetDistanceM !== null) {
    parts.push(
      `${formatNumber(fromMetres(item.targetDistanceM, units.distance), 2)} ${units.distance}`,
    );
  }
  return parts.join(' · ');
}
