import type { Migration } from '../driver';
import { SEED_PROGRAMS } from '../seed/programs';

// Fixed so seed rows are identical on every install: 2026-11-18T00:00:00Z.
const SEEDED_AT = Date.UTC(2026, 10, 18);

/**
 * Target snapshot columns on session exercises (sessions keep the targets they started with)
 * and the built-in programs with their routines, items and days.
 */
export const seedPrograms: Migration = {
  version: 6,
  name: 'built-in programs and session targets',
  up: async (db) => {
    const columns = await db.all<{ name: string }>('PRAGMA table_info(session_exercises)');
    if (!columns.some((c) => c.name === 'target_sets')) {
      await db.exec(`
        ALTER TABLE session_exercises ADD COLUMN target_sets INTEGER CHECK (target_sets > 0);
        ALTER TABLE session_exercises ADD COLUMN target_reps_min INTEGER CHECK (target_reps_min > 0);
        ALTER TABLE session_exercises ADD COLUMN target_reps_max INTEGER CHECK (target_reps_max > 0);
        ALTER TABLE session_exercises ADD COLUMN target_hold_s INTEGER CHECK (target_hold_s > 0);
        ALTER TABLE session_exercises ADD COLUMN target_duration_s INTEGER CHECK (target_duration_s > 0);
        ALTER TABLE session_exercises ADD COLUMN target_distance_m INTEGER CHECK (target_distance_m > 0);
      `);
    }

    for (const p of SEED_PROGRAMS) {
      await db.run(
        `INSERT OR IGNORE INTO programs
           (id, name, description, target_audience, level, objective, category_id, days_per_week,
            duration_weeks, equipment, is_builtin, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
        [
          p.id,
          p.name,
          p.description,
          p.targetAudience,
          p.level,
          p.objective,
          p.categoryId,
          p.daysPerWeek,
          p.durationWeeks,
          p.equipment,
          SEEDED_AT,
          SEEDED_AT,
        ],
      );
      for (const r of p.routines) {
        await db.run(
          `INSERT OR IGNORE INTO routines
             (id, name, description, activity_type_id, program_id, is_builtin, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, 1, ?, ?)`,
          [r.id, r.name, r.description, r.activityTypeId, p.id, SEEDED_AT, SEEDED_AT],
        );
        for (const [position, i] of r.items.entries()) {
          await db.run(
            `INSERT OR IGNORE INTO routine_items
               (id, routine_id, position, exercise_id, target_sets, target_reps_min, target_reps_max,
                target_hold_s, target_duration_s, target_distance_m, rest_s, notes)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              i.id,
              r.id,
              position,
              i.exerciseId,
              i.targetSets,
              i.targetRepsMin,
              i.targetRepsMax,
              i.targetHoldS,
              i.targetDurationS,
              i.targetDistanceM,
              i.restS,
              i.notes,
            ],
          );
        }
      }
      for (const [index, d] of p.days.entries()) {
        await db.run(
          `INSERT OR IGNORE INTO program_days (id, program_id, week_no, day_no, routine_id, label)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [`${p.id}:day:${index + 1}`, p.id, d.weekNo, d.dayNo, d.routineId, d.label],
        );
      }
    }
  },
};
