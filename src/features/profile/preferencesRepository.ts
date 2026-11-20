import { notifyChange } from '@/db/changes';
import type { Db } from '@/db/driver';
import type { DistanceUnit, WeightUnit } from '@/domain/units';

export type Preferences = {
  weightUnit: WeightUnit;
  distanceUnit: DistanceUnit;
  /** 0 = Sunday … 6 = Saturday. */
  weekStartsOn: number;
};

const DEFAULTS: Preferences = { weightUnit: 'kg', distanceUnit: 'km', weekStartsOn: 1 };

export async function getPreferences(db: Db): Promise<Preferences> {
  const row = await db.get<{
    weight_unit: WeightUnit;
    distance_unit: DistanceUnit;
    week_starts_on: number;
  }>('SELECT weight_unit, distance_unit, week_starts_on FROM user_profile WHERE id = 1');
  return row
    ? {
        weightUnit: row.weight_unit,
        distanceUnit: row.distance_unit,
        weekStartsOn: row.week_starts_on,
      }
    : DEFAULTS;
}

/** Updates the single profile row, creating it with defaults on first use. */
export async function setPreferences(
  db: Db,
  patch: Partial<Preferences>,
  now: number,
): Promise<void> {
  await db.transaction(async (tx) => {
    const next = { ...(await getPreferences(tx)), ...patch };
    await tx.run(
      `INSERT INTO user_profile (id, weight_unit, distance_unit, week_starts_on, created_at, updated_at)
       VALUES (1, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET weight_unit = excluded.weight_unit,
         distance_unit = excluded.distance_unit, week_starts_on = excluded.week_starts_on,
         updated_at = excluded.updated_at`,
      [next.weightUnit, next.distanceUnit, next.weekStartsOn, now, now],
    );
  });
  notifyChange(['user_profile']);
}
