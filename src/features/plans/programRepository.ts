import { notifyChange } from '@/db/changes';
import type { Db, SqlValue } from '@/db/driver';
import { addDays, isLocalDate } from '@/domain/dates';
import { newId } from '@/lib/ids';

import { copyItems, getRoutine } from './routineRepository';
import type { Routine } from './types';

export type ProgramLevel = 'beginner' | 'intermediate' | 'advanced';
export type ProgramEquipment = 'none' | 'minimal' | 'gym';

export type ProgramSummary = {
  id: string;
  name: string;
  description: string;
  targetAudience: string;
  level: ProgramLevel;
  objective: string | null;
  categoryId: string | null;
  daysPerWeek: number;
  durationWeeks: number;
  equipment: ProgramEquipment;
};

export type ProgramDay = {
  id: string;
  weekNo: number;
  dayNo: number;
  routineId: string;
  routineName: string;
};

export type Program = ProgramSummary & {
  isBuiltin: boolean;
  routines: Routine[];
  days: ProgramDay[];
};

/** Thrown when adopting the program that is already active. */
export class AlreadyFollowingError extends Error {
  constructor() {
    super("You're already following this program");
    this.name = 'AlreadyFollowingError';
  }
}

/** Thrown when adopting a program while another one is active. */
export class ActiveProgramError extends Error {
  readonly activeProgramId: string;
  constructor(activeProgramId: string) {
    super('Another program is active');
    this.name = 'ActiveProgramError';
    this.activeProgramId = activeProgramId;
  }
}

type ProgramRow = {
  id: string;
  name: string;
  description: string | null;
  target_audience: string | null;
  level: ProgramLevel;
  objective: string | null;
  category_id: string | null;
  days_per_week: number;
  duration_weeks: number;
  equipment: ProgramEquipment;
  is_builtin: number;
};

const toSummary = (r: ProgramRow): ProgramSummary => ({
  id: r.id,
  name: r.name,
  description: r.description ?? '',
  targetAudience: r.target_audience ?? '',
  level: r.level,
  objective: r.objective,
  categoryId: r.category_id,
  daysPerWeek: r.days_per_week,
  durationWeeks: r.duration_weeks,
  equipment: r.equipment,
});

const COLUMNS = `id, name, description, target_audience, level, objective, category_id,
  days_per_week, duration_weeks, equipment, is_builtin`;

export type ProgramFilters = {
  level?: ProgramLevel;
  categoryId?: string;
  daysPerWeek?: number;
  equipment?: ProgramEquipment;
};

/** Built-in programs in their catalogue order, optionally filtered. */
export async function listPrograms(db: Db, filters: ProgramFilters): Promise<ProgramSummary[]> {
  const where = ['is_builtin = 1', 'archived_at IS NULL'];
  const params: SqlValue[] = [];
  if (filters.level) {
    where.push('level = ?');
    params.push(filters.level);
  }
  if (filters.categoryId) {
    where.push('category_id = ?');
    params.push(filters.categoryId);
  }
  if (filters.daysPerWeek) {
    where.push('days_per_week = ?');
    params.push(filters.daysPerWeek);
  }
  if (filters.equipment) {
    where.push('equipment = ?');
    params.push(filters.equipment);
  }
  const rows = await db.all<ProgramRow>(
    `SELECT ${COLUMNS} FROM programs WHERE ${where.join(' AND ')} ORDER BY rowid`,
    params,
  );
  return rows.map(toSummary);
}

export async function getProgram(db: Db, id: string): Promise<Program | null> {
  const row = await db.get<ProgramRow>(`SELECT ${COLUMNS} FROM programs WHERE id = ?`, [id]);
  if (!row) return null;
  const routineIds = await db.all<{ id: string }>(
    'SELECT id FROM routines WHERE program_id = ? ORDER BY rowid',
    [id],
  );
  const routines: Routine[] = [];
  for (const r of routineIds) {
    const routine = await getRoutine(db, r.id);
    if (routine) routines.push(routine);
  }
  const days = await db.all<{
    id: string;
    week_no: number;
    day_no: number;
    routine_id: string;
    routine_name: string;
  }>(
    `SELECT d.id, d.week_no, d.day_no, d.routine_id, r.name AS routine_name
     FROM program_days d JOIN routines r ON r.id = d.routine_id
     WHERE d.program_id = ? ORDER BY d.week_no, d.day_no`,
    [id],
  );
  return {
    ...toSummary(row),
    isBuiltin: row.is_builtin === 1,
    routines,
    days: days.map((d) => ({
      id: d.id,
      weekNo: d.week_no,
      dayNo: d.day_no,
      routineId: d.routine_id,
      routineName: d.routine_name,
    })),
  };
}

export type ActiveProgram = {
  id: string;
  name: string;
  sourceProgramId: string | null;
  startDate: string | null;
};

export async function getActiveProgram(db: Db): Promise<ActiveProgram | null> {
  const row = await db.get<{ id: string; name: string; source_program_id: string | null }>(
    `SELECT id, name, source_program_id FROM programs
     WHERE is_builtin = 0 AND is_active = 1 AND archived_at IS NULL`,
  );
  if (!row) return null;
  const start = await db.get<{ d: string | null }>(
    `SELECT MIN(s.local_date) AS d FROM scheduled_activities s
     JOIN program_days d ON d.id = s.program_day_id WHERE d.program_id = ?`,
    [row.id],
  );
  return {
    id: row.id,
    name: row.name,
    sourceProgramId: row.source_program_id,
    startDate: start?.d ?? null,
  };
}

/**
 * Adopts a program: copies it with its routines (the copy is the user's to edit; the original
 * never changes), makes it the active program and plans every session from `startDate`
 * (day 1). A program that only defines week 1 repeats it for its whole duration.
 */
export async function adoptProgram(
  db: Db,
  programId: string,
  startDate: string,
  now: number,
  options: { replaceActive?: boolean; today?: string } = {},
): Promise<string> {
  if (!isLocalDate(startDate)) throw new RangeError(`Not a calendar date: ${startDate}`);
  const source = await getProgram(db, programId);
  if (!source) throw new Error(`Program ${programId} not found`);
  const copyId = newId();

  await db.transaction(async (tx) => {
    const active = await tx.get<{ id: string; source_program_id: string | null }>(
      `SELECT id, source_program_id FROM programs
       WHERE is_builtin = 0 AND is_active = 1 AND archived_at IS NULL`,
    );
    if (active) {
      const today = options.today ?? startDate;
      const upcoming = await tx.get(
        `SELECT 1 FROM scheduled_activities s JOIN program_days d ON d.id = s.program_day_id
         WHERE d.program_id = ? AND s.status = 'planned' AND s.local_date >= ? LIMIT 1`,
        [active.id, today],
      );
      if (!upcoming) {
        // The active program has run its course: end it quietly.
        await deactivate(tx, active.id, today, now);
      } else if (active.source_program_id === programId) {
        throw new AlreadyFollowingError();
      } else if (options.replaceActive) {
        await deactivate(tx, active.id, today, now);
      } else {
        throw new ActiveProgramError(active.id);
      }
    }

    await tx.run(
      `INSERT INTO programs (id, name, description, target_audience, level, objective, category_id,
         days_per_week, duration_weeks, equipment, is_builtin, source_program_id, is_active,
         adopted_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 1, ?, ?, ?)`,
      [
        copyId,
        source.name,
        source.description,
        source.targetAudience,
        source.level,
        source.objective,
        source.categoryId,
        source.daysPerWeek,
        source.durationWeeks,
        source.equipment,
        source.id,
        now,
        now,
        now,
      ],
    );

    const routineCopy = new Map<string, { id: string; activityTypeId: string }>();
    for (const r of source.routines) {
      const id = newId();
      await tx.run(
        `INSERT INTO routines (id, name, description, activity_type_id, program_id, is_builtin, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 0, ?, ?)`,
        [id, r.name, r.description, r.activityTypeId, copyId, now, now],
      );
      await copyItems(tx, r.items, id);
      routineCopy.set(r.id, { id, activityTypeId: r.activityTypeId });
    }

    const dayCopy = new Map<string, string>();
    for (const d of source.days) {
      const id = newId();
      await tx.run(
        'INSERT INTO program_days (id, program_id, week_no, day_no, routine_id) VALUES (?, ?, ?, ?, ?)',
        [id, copyId, d.weekNo, d.dayNo, routineCopy.get(d.routineId)!.id],
      );
      dayCopy.set(d.id, id);
    }

    for (let week = 1; week <= source.durationWeeks; week++) {
      const ofWeek = source.days.filter((d) => d.weekNo === week);
      const template = ofWeek.length > 0 ? ofWeek : source.days.filter((d) => d.weekNo === 1);
      for (const d of template) {
        const routine = routineCopy.get(d.routineId)!;
        await tx.run(
          `INSERT INTO scheduled_activities (id, local_date, routine_id, activity_type_id, program_day_id, status)
           VALUES (?, ?, ?, ?, ?, 'planned')`,
          [
            newId(),
            addDays(startDate, (week - 1) * 7 + d.dayNo - 1),
            routine.id,
            routine.activityTypeId,
            dayCopy.get(d.id)!,
          ],
        );
      }
    }
  });
  notifyChange(['programs', 'routines', 'scheduled_activities']);
  return copyId;
}

/**
 * Ends a program: planned days from `today` on are removed and its routines leave My routines
 * (archived, so past sessions and past plans still point at them).
 */
async function deactivate(tx: Db, programId: string, today: string, now: number): Promise<void> {
  await tx.run('UPDATE programs SET is_active = 0, updated_at = ? WHERE id = ?', [now, programId]);
  await tx.run(
    `DELETE FROM scheduled_activities WHERE status = 'planned' AND local_date >= ?
     AND program_day_id IN (SELECT id FROM program_days WHERE program_id = ?)`,
    [today, programId],
  );
  await tx.run(
    'UPDATE routines SET archived_at = ?, updated_at = ? WHERE program_id = ? AND archived_at IS NULL',
    [now, now, programId],
  );
}

/** Stops the active program: planned days from `today` on are removed; the past is kept. */
export async function stopProgram(db: Db, today: string, now: number): Promise<void> {
  await db.transaction(async (tx) => {
    const active = await tx.get<{ id: string }>(
      'SELECT id FROM programs WHERE is_builtin = 0 AND is_active = 1 AND archived_at IS NULL',
    );
    if (active) await deactivate(tx, active.id, today, now);
  });
  notifyChange(['programs', 'routines', 'scheduled_activities']);
}
