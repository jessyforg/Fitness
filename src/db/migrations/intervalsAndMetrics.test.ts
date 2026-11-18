import { createTestDb } from '../testing/createTestDb';

test('interval details hold the timer state', async () => {
  const db = await createTestDb();
  const columns = (await db.all<{ name: string }>('PRAGMA table_info(interval_details)')).map(
    (c) => c.name,
  );
  expect(columns).toEqual(
    expect.arrayContaining(['timer_started_at', 'paused_at', 'paused_ms', 'skipped_ms']),
  );
});

test('built-in sports metrics are available', async () => {
  const db = await createTestDb();
  const rows = await db.all<{ key: string; unit: string | null; value_kind: string }>(
    'SELECT key, unit, value_kind FROM metric_definitions WHERE is_builtin = 1 ORDER BY key',
  );
  expect(rows.map((r) => r.key)).toEqual([
    'elevation_gain',
    'games_won',
    'goals',
    'laps',
    'points',
    'rounds',
    'sets_won',
  ]);
  expect(rows.find((r) => r.key === 'elevation_gain')).toMatchObject({
    unit: 'm',
    value_kind: 'integer',
  });
});
