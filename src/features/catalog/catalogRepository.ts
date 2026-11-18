import { notifyChange } from '@/db/changes';
import type { Db, SqlValue } from '@/db/driver';
import type { Equipment, ExerciseMeasure, Muscle, TrackingMode } from '@/domain/catalog';
import {
  nameKey,
  normaliseName,
  validateExerciseInput,
  type ExerciseInput,
  type ExerciseInputErrors,
} from '@/domain/exerciseInput';
import { defaultLoadMode } from '@/domain/loadMode';
import { newId } from '@/lib/ids';

import type {
  ActivityCategory,
  ActivityType,
  ExerciseDetail,
  ExerciseFilters,
  ExerciseSummary,
} from './types';

/** Tracking modes whose sessions are built from exercises. */
const EXERCISE_MODES: TrackingMode[] = ['strength', 'interval', 'mobility'];

type CategoryRow = { id: string; key: string; name: string; tracking_mode: TrackingMode };
type ActivityTypeRow = {
  id: string;
  category_id: string;
  name: string;
  supports_distance: number;
  is_builtin: number;
};
type ExerciseRow = {
  id: string;
  name: string;
  category_id: string;
  equipment: Equipment;
  is_builtin: number;
  media_uri: string | null;
};
type ExerciseDetailRow = ExerciseRow & {
  description: string | null;
  instructions: string | null;
  measure: ExerciseMeasure;
  archived_at: number | null;
};
type MuscleRow = { exercise_id: string; muscle: Muscle; role: 'primary' | 'secondary' };

export async function listCategories(db: Db): Promise<ActivityCategory[]> {
  const rows = await db.all<CategoryRow>(
    'SELECT id, key, name, tracking_mode FROM activity_categories ORDER BY sort_order, name',
  );
  return rows.map((r) => ({ id: r.id, key: r.key, name: r.name, trackingMode: r.tracking_mode }));
}

export async function listActivityTypes(db: Db, categoryId?: string): Promise<ActivityType[]> {
  const rows = await db.all<ActivityTypeRow>(
    `SELECT id, category_id, name, supports_distance, is_builtin FROM activity_types
     WHERE archived_at IS NULL AND (? IS NULL OR category_id = ?)
     ORDER BY name COLLATE NOCASE`,
    [categoryId ?? null, categoryId ?? null],
  );
  return rows.map((r) => ({
    id: r.id,
    categoryId: r.category_id,
    name: r.name,
    supportsDistance: r.supports_distance === 1,
    isBuiltin: r.is_builtin === 1,
  }));
}

export type CreateActivityTypeResult =
  { ok: true; id: string } | { ok: false; errors: { name?: string; categoryId?: string } };

/** A user-defined activity (e.g. "Padel"). Names are unique ignoring case and spaces. */
export async function createCustomActivityType(
  db: Db,
  input: { categoryId: string; name: string; supportsDistance: boolean },
): Promise<CreateActivityTypeResult> {
  const name = normaliseName(input.name);
  if (!name) return { ok: false, errors: { name: 'Enter a name' } };
  if (name.length > 60) return { ok: false, errors: { name: 'Use 60 characters or fewer' } };
  const id = newId();
  const result = await db.transaction(async (tx): Promise<CreateActivityTypeResult> => {
    const category = await tx.get('SELECT 1 FROM activity_categories WHERE id = ?', [
      input.categoryId,
    ]);
    if (!category) return { ok: false, errors: { categoryId: 'Choose a category' } };
    const existing = await tx.all<{ name: string }>(
      'SELECT name FROM activity_types WHERE archived_at IS NULL',
    );
    if (existing.some((row) => nameKey(row.name) === nameKey(name))) {
      return { ok: false, errors: { name: 'An activity with this name already exists' } };
    }
    await tx.run(
      `INSERT INTO activity_types (id, category_id, name, supports_distance, is_builtin)
       VALUES (?, ?, ?, ?, 0)`,
      [id, input.categoryId, name, input.supportsDistance ? 1 : 0],
    );
    return { ok: true, id };
  });
  if (result.ok) notifyChange(['activity_types']);
  return result;
}

/** Escapes LIKE wildcards so user search text is matched literally. */
function likePattern(text: string): string {
  return `%${text.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

async function musclesFor(db: Db, ids: string[]): Promise<MuscleRow[]> {
  if (ids.length === 0) return [];
  const placeholders = ids.map(() => '?').join(', ');
  return db.all<MuscleRow>(
    `SELECT exercise_id, muscle, role FROM exercise_muscles
     WHERE exercise_id IN (${placeholders}) ORDER BY muscle`,
    ids,
  );
}

export async function searchExercises(
  db: Db,
  filters: ExerciseFilters,
): Promise<ExerciseSummary[]> {
  const where = ['e.archived_at IS NULL'];
  const params: SqlValue[] = [];
  const query = filters.query?.trim();
  if (query) {
    where.push("e.name LIKE ? ESCAPE '\\'");
    params.push(likePattern(query));
  }
  if (filters.categoryId) {
    where.push('e.category_id = ?');
    params.push(filters.categoryId);
  }
  if (filters.equipment) {
    where.push('e.equipment = ?');
    params.push(filters.equipment);
  }
  if (filters.muscle) {
    where.push(
      "EXISTS (SELECT 1 FROM exercise_muscles m WHERE m.exercise_id = e.id AND m.role = 'primary' AND m.muscle = ?)",
    );
    params.push(filters.muscle);
  }

  const rows = await db.all<ExerciseRow>(
    `SELECT e.id, e.name, e.category_id, e.equipment, e.is_builtin, e.media_uri FROM exercises e
     WHERE ${where.join(' AND ')} ORDER BY e.name COLLATE NOCASE`,
    params,
  );
  const muscles = await musclesFor(
    db,
    rows.map((r) => r.id),
  );
  const primaryByExercise = new Map<string, Muscle[]>();
  for (const m of muscles) {
    if (m.role !== 'primary') continue;
    const list = primaryByExercise.get(m.exercise_id);
    if (list) list.push(m.muscle);
    else primaryByExercise.set(m.exercise_id, [m.muscle]);
  }
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    categoryId: r.category_id,
    equipment: r.equipment,
    primaryMuscles: primaryByExercise.get(r.id) ?? [],
    isBuiltin: r.is_builtin === 1,
    mediaUri: r.media_uri,
  }));
}

export async function getExercise(db: Db, id: string): Promise<ExerciseDetail | null> {
  const row = await db.get<ExerciseDetailRow>(
    `SELECT id, name, category_id, equipment, is_builtin, media_uri, description, instructions, measure, archived_at
     FROM exercises WHERE id = ?`,
    [id],
  );
  if (!row) return null;
  const muscles = await musclesFor(db, [id]);
  const byRole = (role: MuscleRow['role']) =>
    muscles.filter((m) => m.role === role).map((m) => m.muscle);
  return {
    id: row.id,
    name: row.name,
    categoryId: row.category_id,
    equipment: row.equipment,
    isBuiltin: row.is_builtin === 1,
    mediaUri: row.media_uri,
    description: row.description ?? '',
    instructions: (row.instructions ?? '').split('\n').filter((line) => line.trim() !== ''),
    measure: row.measure,
    primaryMuscles: byRole('primary'),
    secondaryMuscles: byRole('secondary'),
    archived: row.archived_at !== null,
  };
}

export type CreateExerciseResult =
  { ok: true; id: string } | { ok: false; errors: ExerciseInputErrors };

export async function createCustomExercise(
  db: Db,
  input: ExerciseInput,
  now: number,
): Promise<CreateExerciseResult> {
  const validation = validateExerciseInput(input);
  if (!validation.ok) return validation;
  const value = validation.value;

  const category = await db.get<{ key: string; tracking_mode: TrackingMode }>(
    'SELECT key, tracking_mode FROM activity_categories WHERE id = ?',
    [value.categoryId],
  );
  if (!category || !EXERCISE_MODES.includes(category.tracking_mode)) {
    return { ok: false, errors: { categoryId: 'Choose a category' } };
  }

  const id = newId();
  // The duplicate check and the insert share one transaction, so two saves of the same
  // name cannot both pass the check. Names are compared in JavaScript because SQLite's
  // lower() only folds ASCII letters.
  const created = await db.transaction(async (tx) => {
    const key = nameKey(value.name);
    const existing = await tx.all<{ name: string }>(
      'SELECT name FROM exercises WHERE archived_at IS NULL',
    );
    if (existing.some((row) => nameKey(row.name) === key)) return false;

    await tx.run(
      `INSERT INTO exercises (id, category_id, name, description, instructions, equipment, measure, load_mode, is_builtin, created_at, updated_at)
       VALUES (?, ?, ?, ?, NULL, ?, ?, ?, 0, ?, ?)`,
      [
        id,
        value.categoryId,
        value.name,
        value.description || null,
        value.equipment,
        value.measure,
        defaultLoadMode(category.key, value.measure),
        now,
        now,
      ],
    );
    const muscles = [
      ...value.primaryMuscles.map((m) => [m, 'primary'] as const),
      ...value.secondaryMuscles.map((m) => [m, 'secondary'] as const),
    ];
    for (const [muscle, role] of muscles) {
      await tx.run('INSERT INTO exercise_muscles (exercise_id, muscle, role) VALUES (?, ?, ?)', [
        id,
        muscle,
        role,
      ]);
    }
    return true;
  });
  if (!created) {
    return { ok: false, errors: { name: 'An exercise with this name already exists' } };
  }
  notifyChange(['exercises']);
  return { ok: true, id };
}

/** Hides a custom exercise. History that references it keeps working. */
export async function archiveExercise(db: Db, id: string, now: number): Promise<void> {
  const row = await db.get<{ is_builtin: number }>(
    'SELECT is_builtin FROM exercises WHERE id = ?',
    [id],
  );
  if (!row) throw new Error(`Exercise ${id} not found`);
  if (row.is_builtin === 1) throw new Error('Built-in exercises cannot be archived');
  await db.run(
    'UPDATE exercises SET archived_at = ?, updated_at = ? WHERE id = ? AND archived_at IS NULL',
    [now, now, id],
  );
  notifyChange(['exercises']);
}
