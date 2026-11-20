import type { Db } from '../driver';

/** Small deterministic PRNG (mulberry32), so generated data is the same on every run. */
function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pad = (n: number) => String(n).padStart(2, '0');
const localDateOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export type GeneratedHistory = {
  sessions: number;
  sets: number;
  measurements: number;
  /** Exercises and cardio activity types that have completed sessions. */
  exerciseIds: string[];
  cardioTypeIds: string[];
  firstDate: string;
  lastDate: string;
};

export type GenerateOptions = {
  /** Last day of the generated history (YYYY-MM-DD); it runs `years` back from here. */
  until: string;
  years: number;
  seed?: number;
};

/**
 * Fills a migrated database with years of plausible training: four or five sessions a week
 * (strength days with warm-ups and working sets, runs and rides with distances), a body-weight
 * entry most mornings, and some planned days. Inserts directly in one transaction, for
 * performance tests; personal records are not built (call `rebuildRecords` for that).
 */
export async function generateHistory(db: Db, options: GenerateOptions): Promise<GeneratedHistory> {
  const rand = random(options.seed ?? 7);
  const pick = <T>(list: T[]): T => list[Math.floor(rand() * list.length)]!;

  const strengthType = await db.get<{ id: string }>(
    `SELECT t.id FROM activity_types t JOIN activity_categories c ON c.id = t.category_id
     WHERE c.tracking_mode = 'strength' ORDER BY t.id LIMIT 1`,
  );
  const cardioTypes = await db.all<{ id: string; name: string }>(
    `SELECT t.id, t.name FROM activity_types t JOIN activity_categories c ON c.id = t.category_id
     WHERE c.tracking_mode = 'cardio' AND t.supports_distance = 1 ORDER BY t.id LIMIT 2`,
  );
  const lifts = await db.all<{ id: string; name: string }>(
    `SELECT e.id, e.name FROM exercises e JOIN activity_categories c ON c.id = e.category_id
     WHERE c.tracking_mode = 'strength' AND e.measure = 'reps_weight' AND e.equipment = 'barbell'
     ORDER BY e.id LIMIT 10`,
  );
  if (!strengthType || cardioTypes.length === 0 || lifts.length < 5) {
    throw new Error('generateHistory needs the seeded catalogue');
  }

  const [y, m, d] = options.until.split('-').map(Number) as [number, number, number];
  const end = new Date(y, m - 1, d);
  const start = new Date(y - options.years, m - 1, d + 1);
  const used = { exercises: new Set<string>(), cardio: new Set<string>() };
  let sessions = 0;
  let sets = 0;
  let measurements = 0;
  let bodyG = 86_000;

  await db.transaction(async (tx) => {
    for (let day = new Date(start), n = 0; day <= end; day.setDate(day.getDate() + 1), n++) {
      const localDate = localDateOf(day);
      const progress = n / (options.years * 365);

      if (rand() < 0.8) {
        bodyG = Math.max(60_000, bodyG + Math.round((rand() - 0.55) * 300));
        const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 7).getTime();
        await tx.run(
          `INSERT INTO body_measurements (id, metric, value, measured_at, local_date)
           VALUES (?, 'weight', ?, ?, ?)`,
          [`gen:m:${n}`, bodyG, at, localDate],
        );
        measurements++;
      }

      if (n % 9 === 0) {
        await tx.run(
          `INSERT INTO scheduled_activities (id, local_date, activity_type_id, status)
           VALUES (?, ?, ?, ?)`,
          [`gen:p:${n}`, localDate, strengthType.id, rand() < 0.8 ? 'completed' : 'skipped'],
        );
      }

      if (rand() > 0.64) continue;
      const id = `gen:s:${n}`;
      const startedAt = new Date(
        day.getFullYear(),
        day.getMonth(),
        day.getDate(),
        17 + Math.floor(rand() * 3),
        Math.floor(rand() * 60),
      ).getTime();
      const strength = rand() < 0.6;
      const durationS = strength
        ? 3000 + Math.floor(rand() * 1800)
        : 1500 + Math.floor(rand() * 2400);
      const typeId = strength ? strengthType.id : pick(cardioTypes).id;
      await tx.run(
        `INSERT INTO sessions (id, activity_type_id, status, title, started_at, ended_at, local_date,
           duration_s, intensity, notes, created_at, updated_at)
         VALUES (?, ?, 'completed', ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          typeId,
          strength ? (n % 2 ? 'Upper body' : 'Lower body') : 'Evening run',
          startedAt,
          startedAt + durationS * 1000,
          localDate,
          durationS,
          5 + Math.floor(rand() * 4),
          rand() < 0.1 ? 'Felt strong, slept well' : null,
          startedAt,
          startedAt,
        ],
      );
      sessions++;

      if (!strength) {
        used.cardio.add(typeId);
        const distanceM = 3000 + Math.floor(rand() * 9000);
        await tx.run(
          'INSERT INTO cardio_details (session_id, distance_m, environment) VALUES (?, ?, ?)',
          [id, distanceM, 'outdoor'],
        );
        continue;
      }

      const chosen = [...lifts].sort(() => rand() - 0.5).slice(0, 5);
      for (const [position, lift] of chosen.entries()) {
        used.exercises.add(lift.id);
        const seId = `${id}:e${position}`;
        await tx.run(
          `INSERT INTO session_exercises (id, session_id, exercise_id, position, exercise_name, target_rest_s)
           VALUES (?, ?, ?, ?, ?, 120)`,
          [seId, id, lift.id, position, lift.name],
        );
        const workG = Math.round((40_000 + progress * 40_000 + rand() * 10_000) / 2500) * 2500;
        for (let s = 0; s < 5; s++) {
          const warmup = s === 0;
          await tx.run(
            `INSERT INTO session_sets (id, session_exercise_id, position, set_kind, load_mode, reps,
               weight_g, rest_s, completed_at)
             VALUES (?, ?, ?, ?, 'external', ?, ?, 120, ?)`,
            [
              `${seId}:${s}`,
              seId,
              s,
              warmup ? 'warmup' : 'normal',
              warmup ? 10 : 5 + Math.floor(rand() * 4),
              warmup ? Math.round(workG / 2) : workG,
              startedAt + (position * 5 + s + 1) * 150_000,
            ],
          );
          sets++;
        }
      }
    }
  });

  return {
    sessions,
    sets,
    measurements,
    exerciseIds: [...used.exercises],
    cardioTypeIds: [...used.cardio],
    firstDate: localDateOf(start),
    lastDate: options.until,
  };
}
