import { ChipGroup } from '@/components';
import { useDb, useQuery } from '@/db';
import { Card, spacing } from '@/design';
import type { DistanceUnit, WeightUnit } from '@/domain/units';

import { getPreferences, setPreferences } from './preferencesRepository';

const WEIGHT = [
  { value: 'kg', label: 'kg' },
  { value: 'lb', label: 'lb' },
];
const DISTANCE = [
  { value: 'km', label: 'km' },
  { value: 'mi', label: 'mi' },
];

/** Weight and distance units. Stored values never change; only how they are shown and entered. */
export function UnitsCard() {
  const db = useDb();
  const prefs = useQuery((d) => getPreferences(d), [], ['user_profile']);
  if (!prefs.data) return null;
  const { weightUnit, distanceUnit } = prefs.data;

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
    </Card>
  );
}
