import { notifyChange } from '@/db/changes';
import type { Db } from '@/db/driver';
import { BODY_METRIC_LABELS, isPlausible, type BodyMetric } from '@/domain/body';
import { isLocalDate } from '@/domain/dates';
import { newId } from '@/lib/ids';

export type Measurement = {
  id: string;
  metric: BodyMetric;
  /** Grams, millimetres, or hundredths of a percent. */
  value: number;
  localDate: string;
  note: string | null;
};

export class MeasurementError extends Error {}

/** Records one measurement. `value` is the stored integer (see `toStored`). */
export async function addMeasurement(
  db: Db,
  input: { metric: BodyMetric; value: number; localDate: string; note?: string | null },
  now: number,
): Promise<string> {
  if (!isLocalDate(input.localDate)) throw new MeasurementError('Choose a valid date');
  if (!isPlausible(input.metric, input.value)) {
    throw new MeasurementError(
      `That ${BODY_METRIC_LABELS[input.metric].toLowerCase()} looks wrong`,
    );
  }
  const id = newId();
  await db.run(
    `INSERT INTO body_measurements (id, metric, value, measured_at, local_date, note)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [id, input.metric, input.value, now, input.localDate, input.note?.trim() || null],
  );
  notifyChange(['body_measurements']);
  return id;
}

/** Measurements are not referenced by sessions, so removing one is a real delete. */
export async function deleteMeasurement(db: Db, id: string): Promise<void> {
  await db.run('DELETE FROM body_measurements WHERE id = ?', [id]);
  notifyChange(['body_measurements']);
}

/** Oldest first; same-day entries in the order they were made. */
export async function listMeasurements(db: Db, metric?: BodyMetric): Promise<Measurement[]> {
  const rows = await db.all<{
    id: string;
    metric: BodyMetric;
    value: number;
    local_date: string;
    note: string | null;
  }>(
    `SELECT id, metric, value, local_date, note FROM body_measurements
     ${metric ? 'WHERE metric = ?' : ''} ORDER BY local_date, measured_at`,
    metric ? [metric] : [],
  );
  return rows.map((r) => ({
    id: r.id,
    metric: r.metric,
    value: r.value,
    localDate: r.local_date,
    note: r.note,
  }));
}
