import { migrations } from '../migrations';
import { seedPrograms } from '../migrations/006_programs';
import { createTestDb } from '../testing/createTestDb';
import { SEED_ACTIVITY_TYPES, SEED_CATEGORIES, SEED_EXERCISES } from './catalog';
import { SEED_PROGRAMS } from './programs';
import { SEED_EXERCISES_V3 } from './workoutGuide';

const EXERCISES = new Map([...SEED_EXERCISES, ...SEED_EXERCISES_V3].map((e) => [e.id, e]));
const ACTIVITIES = new Set(SEED_ACTIVITY_TYPES.map((t) => t.id));
const CATEGORIES = new Set(SEED_CATEGORIES.map((c) => c.id));

describe('built-in programs', () => {
  test('the ten programs from the requirements are present', () => {
    expect(SEED_PROGRAMS.map((p) => p.name)).toEqual([
      'Beginner Full Body',
      'Upper/Lower',
      'Push/Pull/Legs',
      'Strength Development',
      'Hypertrophy Training',
      'Beginner Running',
      '5K Preparation',
      'Bodyweight Training',
      'Mobility and Flexibility',
      'General Fitness',
    ]);
  });

  test('ids are unique', () => {
    const ids = SEED_PROGRAMS.flatMap((p) => [
      p.id,
      ...p.routines.flatMap((r) => [r.id, ...r.items.map((i) => i.id)]),
    ]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test.each(SEED_PROGRAMS.map((p) => [p.name, p] as const))(
    '%s is complete and consistent',
    (_n, p) => {
      expect(p.description.length).toBeGreaterThan(40);
      expect(p.targetAudience.length).toBeGreaterThan(10);
      if (p.categoryId) expect(CATEGORIES).toContain(p.categoryId);
      const routineIds = new Set(p.routines.map((r) => r.id));
      for (const day of p.days) {
        expect(routineIds).toContain(day.routineId);
        expect(day.dayNo).toBeGreaterThanOrEqual(1);
        expect(day.dayNo).toBeLessThanOrEqual(7);
        expect(day.weekNo).toBeLessThanOrEqual(p.durationWeeks);
      }
      // Each week holds exactly days_per_week sessions.
      const weeks = new Set(p.days.map((d) => d.weekNo));
      for (const week of weeks) {
        expect(p.days.filter((d) => d.weekNo === week)).toHaveLength(p.daysPerWeek);
      }
      // No routine is unused.
      for (const r of p.routines) expect(p.days.some((d) => d.routineId === r.id)).toBe(true);
    },
  );

  test.each(
    SEED_PROGRAMS.flatMap((p) => p.routines.map((r) => [`${p.name} / ${r.name}`, r] as const)),
  )('%s has valid items', (_n, r) => {
    expect(ACTIVITIES).toContain(r.activityTypeId);
    expect(r.items.length).toBeGreaterThan(0);
    for (const item of r.items) {
      if (item.exerciseId === null) {
        expect(item.targetDurationS ?? item.targetDistanceM).toBeTruthy();
        continue;
      }
      const exercise = EXERCISES.get(item.exerciseId);
      expect(exercise).toBeDefined();
      expect(item.targetSets).toBeGreaterThan(0);
      if (exercise!.measure === 'hold' || exercise!.measure === 'duration') {
        expect(item.targetHoldS).toBeGreaterThan(0);
        expect(item.targetRepsMin).toBeNull();
      } else {
        expect(item.targetRepsMin).toBeGreaterThan(0);
        expect(item.targetRepsMax).toBeGreaterThanOrEqual(item.targetRepsMin!);
      }
    }
  });
});

describe('migration 006', () => {
  test('seeds every program, routine, item and day as built-in', async () => {
    const db = await createTestDb();
    const count = async (sql: string) => (await db.get<{ n: number }>(sql))!.n;
    expect(await count('SELECT COUNT(*) AS n FROM programs WHERE is_builtin = 1')).toBe(10);
    expect(await count('SELECT COUNT(*) AS n FROM routines WHERE is_builtin = 1')).toBe(
      SEED_PROGRAMS.reduce((n, p) => n + p.routines.length, 0),
    );
    expect(await count('SELECT COUNT(*) AS n FROM routine_items')).toBe(
      SEED_PROGRAMS.reduce((n, p) => n + p.routines.reduce((m, r) => m + r.items.length, 0), 0),
    );
    expect(await count('SELECT COUNT(*) AS n FROM program_days')).toBe(
      SEED_PROGRAMS.reduce((n, p) => n + p.days.length, 0),
    );
  });

  test('adds target snapshot columns to session exercises', async () => {
    const db = await createTestDb();
    const columns = (await db.all<{ name: string }>('PRAGMA table_info(session_exercises)')).map(
      (c) => c.name,
    );
    expect(columns).toEqual(
      expect.arrayContaining([
        'target_sets',
        'target_reps_min',
        'target_reps_max',
        'target_hold_s',
        'target_duration_s',
        'target_distance_m',
      ]),
    );
  });

  test('re-running the seed changes nothing', async () => {
    const db = await createTestDb();
    await db.transaction((tx) => seedPrograms.up(tx));
    expect(await db.get('SELECT COUNT(*) AS n FROM programs')).toEqual({ n: 10 });
    expect(migrations.at(-1)?.version).toBeGreaterThanOrEqual(6);
  });
});
