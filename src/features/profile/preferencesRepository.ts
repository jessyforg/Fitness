import { notifyChange } from '@/db/changes';
import type { Db } from '@/db/driver';
import type { DistanceUnit, WeightUnit } from '@/domain/units';

export type Preferences = { weightUnit: WeightUnit; distanceUnit: DistanceUnit };

const DEFAULTS: Preferences = { weightUnit: 'kg', distanceUnit: 'km' };

export async function getPreferences(db: Db): Promise<Preferences> {
  const row = await db.get<{ weight_unit: WeightUnit; distance_unit: DistanceUnit }>(
    'SELECT weight_unit, distance_unit FROM user_profile WHERE id = 1',
  );
  return row ? { weightUnit: row.weight_unit, distanceUnit: row.distance_unit } : DEFAULTS;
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
      `INSERT INTO user_profile (id, weight_unit, distance_unit, created_at, updated_at)
       VALUES (1, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET weight_unit = excluded.weight_unit,
         distance_unit = excluded.distance_unit, updated_at = excluded.updated_at`,
      [next.weightUnit, next.distanceUnit, now, now],
    );
  });
  notifyChange(['user_profile']);
}
