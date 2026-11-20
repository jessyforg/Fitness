import { notifyChange } from '@/db/changes';
import type { Db } from '@/db/driver';
import { isLocalDate } from '@/domain/dates';
import { goalProgress, type Goal, type GoalKind, type GoalProgress } from '@/domain/goals';
import { listMeasurements } from '@/features/body';
import { heaviestLiftSince, sessionFacts } from '@/features/insights';
import { getPreferences } from '@/features/profile/preferencesRepository';
import { newId } from '@/lib/ids';

export type GoalInput = {
  kind: GoalKind;
  targetValue: number;
  activityTypeId?: string | null;
  categoryId?: string | null;
  exerciseId?: string | null;
  startDate: string;
  dueDate?: string | null;
};

export class GoalError extends Error {}

/** What each kind needs, so a goal can always be measured. */
function validate(input: GoalInput): void {
  if (!Number.isInteger(input.targetValue) || input.targetValue <= 0) {
    throw new GoalError('Enter a target above zero');
  }
  if (!isLocalDate(input.startDate)) throw new GoalError('Choose a valid start date');
  if (input.dueDate != null) {
    if (!isLocalDate(input.dueDate)) throw new GoalError('Choose a valid due date');
    if (input.dueDate < input.startDate) throw new GoalError('The due date is before the start');
  }
  if (input.kind === 'exercise_record' && !input.exerciseId) {
    throw new GoalError('Choose an exercise');
  }
}

type Row = {
  id: string;
  kind: GoalKind;
  target_value: number;
  activity_type_id: string | null;
  category_id: string | null;
  exercise_id: string | null;
  start_date: string;
  due_date: string | null;
  status: Goal['status'];
  scope_name: string | null;
};

export type GoalWithName = Goal & {
  /** The exercise, activity or category it is limited to, if any. */
  scopeName: string | null;
};

const toGoal = (r: Row): GoalWithName => ({
  id: r.id,
  kind: r.kind,
  targetValue: r.target_value,
  activityTypeId: r.activity_type_id,
  categoryId: r.category_id,
  exerciseId: r.exercise_id,
  startDate: r.start_date,
  dueDate: r.due_date,
  status: r.status,
  scopeName: r.scope_name,
});

const SELECT = `SELECT g.id, g.kind, g.target_value, g.activity_type_id, g.category_id,
  g.exercise_id, g.start_date, g.due_date, g.status,
  COALESCE(e.name, t.name, c.name) AS scope_name
  FROM goals g
  LEFT JOIN exercises e ON e.id = g.exercise_id
  LEFT JOIN activity_types t ON t.id = g.activity_type_id
  LEFT JOIN activity_categories c ON c.id = g.category_id`;

export async function createGoal(db: Db, input: GoalInput, now: number): Promise<string> {
  validate(input);
  const id = newId();
  await db.run(
    `INSERT INTO goals (id, kind, target_value, activity_type_id, category_id, exercise_id,
       start_date, due_date, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`,
    [
      id,
      input.kind,
      input.targetValue,
      input.activityTypeId ?? null,
      input.categoryId ?? null,
      input.exerciseId ?? null,
      input.startDate,
      input.dueDate ?? null,
      now,
      now,
    ],
  );
  notifyChange(['goals']);
  return id;
}

export async function updateGoal(db: Db, id: string, input: GoalInput, now: number) {
  validate(input);
  await db.run(
    `UPDATE goals SET kind = ?, target_value = ?, activity_type_id = ?, category_id = ?,
       exercise_id = ?, start_date = ?, due_date = ?, updated_at = ? WHERE id = ?`,
    [
      input.kind,
      input.targetValue,
      input.activityTypeId ?? null,
      input.categoryId ?? null,
      input.exerciseId ?? null,
      input.startDate,
      input.dueDate ?? null,
      now,
      id,
    ],
  );
  notifyChange(['goals']);
}

/** Archived goals leave the active list; they are kept, never deleted. */
export async function setGoalArchived(db: Db, id: string, archived: boolean, now: number) {
  await db.run('UPDATE goals SET status = ?, updated_at = ? WHERE id = ?', [
    archived ? 'archived' : 'active',
    now,
    id,
  ]);
  notifyChange(['goals']);
}

export async function getGoal(db: Db, id: string): Promise<GoalWithName | null> {
  const row = await db.get<Row>(`${SELECT} WHERE g.id = ?`, [id]);
  return row ? toGoal(row) : null;
}

export async function listGoals(db: Db, archived = false): Promise<GoalWithName[]> {
  const rows = await db.all<Row>(
    `${SELECT} WHERE g.status ${archived ? "= 'archived'" : "<> 'archived'"}
     ORDER BY g.created_at`,
  );
  return rows.map(toGoal);
}

export type GoalWithProgress = { goal: GoalWithName; progress: GoalProgress };

/** Active goals with progress computed from stored sessions and measurements. */
export async function activeGoalProgress(db: Db, today: string): Promise<GoalWithProgress[]> {
  const goals = await listGoals(db);
  if (goals.length === 0) return [];
  const [facts, prefs, weights] = await Promise.all([
    sessionFacts(db),
    getPreferences(db),
    goals.some((g) => g.kind === 'body_weight') ? listMeasurements(db, 'weight') : [],
  ]);
  const weekly = goals.find(
    (g) => g.kind === 'weekly_sessions' && !g.activityTypeId && !g.categoryId,
  );
  const result: GoalWithProgress[] = [];
  for (const goal of goals) {
    const heaviestLiftG =
      goal.kind === 'exercise_record' && goal.exerciseId
        ? await heaviestLiftSince(db, goal.exerciseId, goal.startDate)
        : null;
    result.push({
      goal,
      progress: goalProgress(goal, {
        today,
        weekStartsOn: prefs.weekStartsOn,
        facts,
        heaviestLiftG,
        bodyWeights: weights.map((w) => ({ localDate: w.localDate, valueG: w.value })),
        weeklyTarget: weekly?.targetValue ?? 1,
      }),
    });
  }
  return result;
}
