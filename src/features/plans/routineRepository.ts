import { notifyChange } from '@/db/changes';
import type { Db, SqlValue } from '@/db/driver';
import type { ExerciseMeasure, TrackingMode } from '@/domain/catalog';
import { normaliseName } from '@/domain/exerciseInput';
import { newId } from '@/lib/ids';

import type { ItemTargets, Routine, RoutineItem, RoutineSummary } from './types';

type RoutineRow = {
  id: string;
  name: string;
  description: string | null;
  activity_type_id: string;
  activity_name: string;
  tracking_mode: TrackingMode;
  program_id: string | null;
  is_builtin: number;
  archived_at: number | null;
};

type ItemRow = {
  id: string;
  position: number;
  exercise_id: string | null;
  exercise_name: string | null;
  measure: ExerciseMeasure | null;
  target_sets: number | null;
  target_reps_min: number | null;
  target_reps_max: number | null;
  target_weight_g: number | null;
  target_hold_s: number | null;
  target_duration_s: number | null;
  target_distance_m: number | null;
  rest_s: number | null;
  notes: string | null;
  superset_next: number;
};

async function write<T>(db: Db, fn: (tx: Db) => Promise<T>): Promise<T> {
  const result = await db.transaction(fn);
  notifyChange(['routines']);
  return result;
}

/** The user's own routines (including copies from adopted programs), newest first. */
export async function listRoutines(db: Db): Promise<RoutineSummary[]> {
  const rows = await db.all<{
    id: string;
    name: string;
    activity_name: string;
    item_count: number;
    program_id: string | null;
  }>(
    `SELECT r.id, r.name, t.name AS activity_name, r.program_id,
            (SELECT COUNT(*) FROM routine_items i WHERE i.routine_id = r.id) AS item_count
     FROM routines r JOIN activity_types t ON t.id = r.activity_type_id
     WHERE r.is_builtin = 0 AND r.archived_at IS NULL
     ORDER BY r.created_at DESC, r.name COLLATE NOCASE`,
  );
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    activityName: r.activity_name,
    itemCount: r.item_count,
    programId: r.program_id,
  }));
}

export async function getRoutine(db: Db, id: string): Promise<Routine | null> {
  const row = await db.get<RoutineRow>(
    `SELECT r.id, r.name, r.description, r.activity_type_id, t.name AS activity_name,
            c.tracking_mode, r.program_id, r.is_builtin, r.archived_at
     FROM routines r
     JOIN activity_types t ON t.id = r.activity_type_id
     JOIN activity_categories c ON c.id = t.category_id
     WHERE r.id = ?`,
    [id],
  );
  if (!row) return null;
  const items = await db.all<ItemRow>(
    `SELECT i.id, i.position, i.exercise_id, e.name AS exercise_name, e.measure, i.target_sets,
            i.target_reps_min, i.target_reps_max, i.target_weight_g, i.target_hold_s,
            i.target_duration_s, i.target_distance_m, i.rest_s, i.notes, i.superset_next
     FROM routine_items i LEFT JOIN exercises e ON e.id = i.exercise_id
     WHERE i.routine_id = ? ORDER BY i.position`,
    [id],
  );
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    activityTypeId: row.activity_type_id,
    activityName: row.activity_name,
    trackingMode: row.tracking_mode,
    programId: row.program_id,
    isBuiltin: row.is_builtin === 1,
    archived: row.archived_at !== null,
    items: items.map(toItem),
  };
}

function toItem(i: ItemRow): RoutineItem {
  return {
    id: i.id,
    position: i.position,
    exerciseId: i.exercise_id,
    exerciseName: i.exercise_name,
    measure: i.measure,
    targetSets: i.target_sets,
    targetRepsMin: i.target_reps_min,
    targetRepsMax: i.target_reps_max,
    targetWeightG: i.target_weight_g,
    targetHoldS: i.target_hold_s,
    targetDurationS: i.target_duration_s,
    targetDistanceM: i.target_distance_m,
    restS: i.rest_s,
    notes: i.notes,
    supersetNext: i.superset_next === 1,
  };
}

function checkName(name: string): string | { error: string } {
  const value = normaliseName(name);
  if (!value) return { error: 'Enter a name' };
  if (value.length > 60) return { error: 'Use 60 characters or fewer' };
  return value;
}

async function requireEditable(tx: Db, id: string): Promise<void> {
  const row = await tx.get<{ is_builtin: number }>('SELECT is_builtin FROM routines WHERE id = ?', [
    id,
  ]);
  if (!row) throw new Error(`Routine ${id} not found`);
  if (row.is_builtin === 1) {
    throw new Error('Built-in routines cannot be changed; duplicate it to make your own');
  }
}

export async function createRoutine(
  db: Db,
  input: { name: string; activityTypeId: string; description?: string },
  now: number,
): Promise<{ ok: true; id: string } | { ok: false; errors: { name?: string } }> {
  const name = checkName(input.name);
  if (typeof name !== 'string') return { ok: false, errors: { name: name.error } };
  const id = newId();
  await write(db, (tx) =>
    tx.run(
      `INSERT INTO routines (id, name, description, activity_type_id, is_builtin, created_at, updated_at)
       VALUES (?, ?, ?, ?, 0, ?, ?)`,
      [id, name, input.description?.trim() || null, input.activityTypeId, now, now],
    ),
  );
  return { ok: true, id };
}

export async function updateRoutine(
  db: Db,
  id: string,
  patch: { name?: string; description?: string | null; activityTypeId?: string },
  now: number,
): Promise<void> {
  const columns: [string, SqlValue][] = [];
  if (patch.name !== undefined) {
    const name = checkName(patch.name);
    if (typeof name !== 'string') throw new RangeError(name.error);
    columns.push(['name', name]);
  }
  if (patch.description !== undefined)
    columns.push(['description', patch.description?.trim() || null]);
  if (patch.activityTypeId !== undefined) columns.push(['activity_type_id', patch.activityTypeId]);
  await write(db, async (tx) => {
    await requireEditable(tx, id);
    if (columns.length === 0) return;
    await tx.run(
      `UPDATE routines SET ${columns.map(([c]) => `${c} = ?`).join(', ')}, updated_at = ? WHERE id = ?`,
      [...columns.map(([, v]) => v), now, id],
    );
  });
}

/** A copy the user owns, also for built-in routines. The copy is not part of any program. */
export async function duplicateRoutine(db: Db, id: string, now: number): Promise<string> {
  const source = await getRoutine(db, id);
  if (!source) throw new Error(`Routine ${id} not found`);
  const copyId = newId();
  const name = `${source.name} (copy)`.slice(0, 60);
  await write(db, async (tx) => {
    await tx.run(
      `INSERT INTO routines (id, name, description, activity_type_id, is_builtin, created_at, updated_at)
       VALUES (?, ?, ?, ?, 0, ?, ?)`,
      [copyId, name, source.description, source.activityTypeId, now, now],
    );
    await copyItems(tx, source.items, copyId);
  });
  return copyId;
}

export async function copyItems(tx: Db, items: RoutineItem[], routineId: string): Promise<void> {
  for (const i of items) {
    await tx.run(
      `INSERT INTO routine_items (id, routine_id, position, exercise_id, target_sets, target_reps_min,
         target_reps_max, target_weight_g, target_hold_s, target_duration_s, target_distance_m, rest_s, notes,
         superset_next)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        newId(),
        routineId,
        i.position,
        i.exerciseId,
        i.targetSets,
        i.targetRepsMin,
        i.targetRepsMax,
        i.targetWeightG,
        i.targetHoldS,
        i.targetDurationS,
        i.targetDistanceM,
        i.restS,
        i.notes,
        i.supersetNext ? 1 : 0,
      ],
    );
  }
}

/** Deletes a routine nobody has used; archives one that sessions reference (history stays). */
export async function deleteRoutine(db: Db, id: string, now: number): Promise<void> {
  await write(db, async (tx) => {
    await requireEditable(tx, id);
    const used = await tx.get('SELECT 1 FROM sessions WHERE routine_id = ? LIMIT 1', [id]);
    if (used) {
      await tx.run('UPDATE routines SET archived_at = ?, updated_at = ? WHERE id = ?', [
        now,
        now,
        id,
      ]);
      await tx.run("DELETE FROM scheduled_activities WHERE routine_id = ? AND status = 'planned'", [
        id,
      ]);
    } else {
      await tx.run('DELETE FROM routines WHERE id = ?', [id]);
    }
  });
}

const POSITIVE: (keyof ItemTargets)[] = [
  'targetSets',
  'targetRepsMin',
  'targetRepsMax',
  'targetHoldS',
  'targetDurationS',
  'targetDistanceM',
];

const LABEL: Record<keyof ItemTargets, string> = {
  targetSets: 'Sets',
  targetRepsMin: 'Reps',
  targetRepsMax: 'Reps',
  targetWeightG: 'Weight',
  targetHoldS: 'Hold time',
  targetDurationS: 'Duration',
  targetDistanceM: 'Distance',
  restS: 'Rest',
  notes: 'Notes',
};

function checkTargets(t: ItemTargets): void {
  for (const key of POSITIVE) {
    const v = t[key];
    if (v !== undefined && v !== null && (!Number.isInteger(v) || (v as number) <= 0)) {
      throw new RangeError(`${LABEL[key]} must be 1 or more`);
    }
  }
  for (const key of ['targetWeightG', 'restS'] as const) {
    const v = t[key];
    if (v !== undefined && v !== null && (!Number.isInteger(v) || v < 0)) {
      throw new RangeError(`${LABEL[key]} must be 0 or more`);
    }
  }
  if (t.targetRepsMin != null && t.targetRepsMax != null && t.targetRepsMax < t.targetRepsMin) {
    throw new RangeError('Maximum reps must be at least the minimum reps');
  }
}

const COLUMN: Record<keyof ItemTargets, string> = {
  targetSets: 'target_sets',
  targetRepsMin: 'target_reps_min',
  targetRepsMax: 'target_reps_max',
  targetWeightG: 'target_weight_g',
  targetHoldS: 'target_hold_s',
  targetDurationS: 'target_duration_s',
  targetDistanceM: 'target_distance_m',
  restS: 'rest_s',
  notes: 'notes',
};

export async function addRoutineItem(
  db: Db,
  routineId: string,
  input: { exerciseId: string | null } & ItemTargets,
): Promise<string> {
  const { exerciseId, ...targets } = input;
  checkTargets(targets);
  const id = newId();
  await write(db, async (tx) => {
    await requireEditable(tx, routineId);
    const { n } = (await tx.get<{ n: number }>(
      'SELECT COUNT(*) AS n FROM routine_items WHERE routine_id = ?',
      [routineId],
    ))!;
    const keys = Object.keys(targets) as (keyof ItemTargets)[];
    await tx.run(
      `INSERT INTO routine_items (id, routine_id, position, exercise_id${keys.map((k) => `, ${COLUMN[k]}`).join('')})
       VALUES (?, ?, ?, ?${keys.map(() => ', ?').join('')})`,
      [id, routineId, n, exerciseId, ...keys.map((k) => (targets[k] ?? null) as SqlValue)],
    );
  });
  return id;
}

/**
 * Adds several exercises in the order given, all or none, each with sensible starting targets
 * for how it is measured: 3 × 30 s holds for timed exercises, otherwise 3 × 8–12.
 */
export async function addExercisesToRoutine(
  db: Db,
  routineId: string,
  exerciseIds: string[],
): Promise<string[]> {
  return write(db, async (tx) => {
    const ids: string[] = [];
    for (const exerciseId of exerciseIds) {
      const exercise = await tx.get<{ measure: string }>(
        'SELECT measure FROM exercises WHERE id = ? AND archived_at IS NULL',
        [exerciseId],
      );
      if (!exercise) throw new Error('That exercise is not available');
      const timed = exercise.measure === 'hold' || exercise.measure === 'duration';
      ids.push(
        await addRoutineItem(tx, routineId, {
          exerciseId,
          targetSets: 3,
          ...(timed
            ? { targetHoldS: 30, restS: 60 }
            : { targetRepsMin: 8, targetRepsMax: 12, restS: 90 }),
        }),
      );
    }
    return ids;
  });
}

async function routineOfItem(tx: Db, itemId: string): Promise<string> {
  const row = await tx.get<{ routine_id: string }>(
    'SELECT routine_id FROM routine_items WHERE id = ?',
    [itemId],
  );
  if (!row) throw new Error(`Routine item ${itemId} not found`);
  await requireEditable(tx, row.routine_id);
  return row.routine_id;
}

export async function updateRoutineItem(db: Db, itemId: string, patch: ItemTargets): Promise<void> {
  checkTargets(patch);
  const keys = Object.keys(patch) as (keyof ItemTargets)[];
  if (keys.length === 0) return;
  await write(db, async (tx) => {
    await routineOfItem(tx, itemId);
    const current = await tx.get<{
      target_reps_min: number | null;
      target_reps_max: number | null;
    }>('SELECT target_reps_min, target_reps_max FROM routine_items WHERE id = ?', [itemId]);
    const min = patch.targetRepsMin !== undefined ? patch.targetRepsMin : current?.target_reps_min;
    const max = patch.targetRepsMax !== undefined ? patch.targetRepsMax : current?.target_reps_max;
    if (min != null && max != null && max < min) {
      throw new RangeError('Maximum reps must be at least the minimum reps');
    }
    await tx.run(
      `UPDATE routine_items SET ${keys.map((k) => `${COLUMN[k]} = ?`).join(', ')} WHERE id = ?`,
      [...keys.map((k) => (patch[k] ?? null) as SqlValue), itemId],
    );
  });
}

async function renumber(tx: Db, routineId: string): Promise<void> {
  const rows = await tx.all<{ id: string }>(
    'SELECT id FROM routine_items WHERE routine_id = ? ORDER BY position',
    [routineId],
  );
  for (const [position, row] of rows.entries()) {
    await tx.run('UPDATE routine_items SET position = ? WHERE id = ?', [position, row.id]);
  }
}

export async function removeRoutineItem(db: Db, itemId: string): Promise<void> {
  await write(db, async (tx) => {
    const routineId = await routineOfItem(tx, itemId);
    const removed = (await tx.get<{ position: number; superset_next: number }>(
      'SELECT position, superset_next FROM routine_items WHERE id = ?',
      [itemId],
    ))!;
    // Removing the last exercise of a superset ends the superset at the one before it.
    if (removed.superset_next === 0) {
      await tx.run(
        'UPDATE routine_items SET superset_next = 0 WHERE routine_id = ? AND position = ?',
        [routineId, removed.position - 1],
      );
    }
    await tx.run('DELETE FROM routine_items WHERE id = ?', [itemId]);
    await renumber(tx, routineId);
  });
}

/** Moves an item one place up (-1) or down (1); at either end nothing changes. */
export async function moveRoutineItem(db: Db, itemId: string, direction: -1 | 1): Promise<void> {
  await write(db, async (tx) => {
    const routineId = await routineOfItem(tx, itemId);
    const rows = await tx.all<{ id: string }>(
      'SELECT id FROM routine_items WHERE routine_id = ? ORDER BY position',
      [routineId],
    );
    const index = rows.findIndex((r) => r.id === itemId);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= rows.length) return;
    const order = rows.map((r) => r.id);
    [order[index], order[target]] = [order[target]!, order[index]!];
    for (const [position, id] of order.entries()) {
      await tx.run('UPDATE routine_items SET position = ? WHERE id = ?', [position, id]);
    }
  });
}

/** Joins a routine item to the next one in a superset, or takes it out. */
export async function setRoutineItemSuperset(
  db: Db,
  itemId: string,
  joined: boolean,
): Promise<void> {
  await write(db, async (tx) => {
    const routineId = await routineOfItem(tx, itemId);
    await requireEditable(tx, routineId);
    await tx.run('UPDATE routine_items SET superset_next = ? WHERE id = ?', [
      joined ? 1 : 0,
      itemId,
    ]);
  });
}
