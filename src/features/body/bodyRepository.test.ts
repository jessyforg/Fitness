import { createTestDb } from '@/db/testing/createTestDb';

import {
  addMeasurement,
  deleteMeasurement,
  listMeasurements,
  MeasurementError,
} from './bodyRepository';

test('measurements are listed oldest first, by metric, and can be deleted', async () => {
  const db = await createTestDb();
  const late = await addMeasurement(
    db,
    { metric: 'weight', value: 79_000, localDate: '2026-11-10' },
    2,
  );
  await addMeasurement(db, { metric: 'weight', value: 80_000, localDate: '2026-11-01' }, 1);
  await addMeasurement(db, { metric: 'waist', value: 820, localDate: '2026-11-01', note: ' ' }, 3);
  expect((await listMeasurements(db, 'weight')).map((m) => m.value)).toEqual([80_000, 79_000]);
  expect(await listMeasurements(db)).toHaveLength(3);
  expect((await listMeasurements(db, 'waist'))[0]!.note).toBeNull();
  await deleteMeasurement(db, late);
  expect((await listMeasurements(db, 'weight')).map((m) => m.value)).toEqual([80_000]);
});

test('implausible values and bad dates are refused', async () => {
  const db = await createTestDb();
  await expect(
    addMeasurement(db, { metric: 'weight', value: 5_000, localDate: '2026-11-01' }, 1),
  ).rejects.toThrow(MeasurementError);
  await expect(
    addMeasurement(db, { metric: 'weight', value: 80_000, localDate: '2026-02-30' }, 1),
  ).rejects.toThrow('valid date');
  expect(await listMeasurements(db)).toEqual([]);
});
