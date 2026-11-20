import { ChipGroup } from '@/components';
import { useDb, useQuery } from '@/db';
import { Card, spacing } from '@/design';
import type { DistanceUnit, WeightUnit } from '@/domain/units';

import { getPreferences, setPreferences } from './preferencesRepository';

const WEIGHT = [
  { value: 'kg', label: 'kg' },
  { value: 'lb', label: 'lb' },
];
const WEEK_START = [
  { value: '1', label: 'Monday' },
  { value: '0', label: 'Sunday' },
  { value: '6', label: 'Saturday' },
];
const DISTANCE = [
  { value: 'km', label: 'km' },
  { value: 'mi', label: 'mi' },
];

/**
 * Weight and distance units and the first day of the week. Stored values never change; only
 * how they are shown and entered.
 */
export function UnitsCard() {
  const db = useDb();
  const prefs = useQuery((d) => getPreferences(d), [], ['user_profile']);
  if (!prefs.data) return null;
  const { weightUnit, distanceUnit, weekStartsOn } = prefs.data;

  return (
    <Card style={{ gap: spacing.md }}>
      <ChipGroup
        label="Weight unit"
        options={WEIGHT}
        selected={[weightUnit]}
        accessibilityPrefix="Weight unit: "
        onToggle={(v) => void setPreferences(db, { weightUnit: v as WeightUnit }, Date.now())}
      />
      <ChipGroup
        label="Distance unit"
        options={DISTANCE}
        selected={[distanceUnit]}
        accessibilityPrefix="Distance unit: "
        onToggle={(v) => void setPreferences(db, { distanceUnit: v as DistanceUnit }, Date.now())}
      />
      <ChipGroup
        label="Week starts on"
        options={WEEK_START}
        selected={[String(weekStartsOn)]}
        accessibilityPrefix="Week starts on "
        onToggle={(v) => void setPreferences(db, { weekStartsOn: Number(v) }, Date.now())}
      />
    </Card>
  );
}
