import { periodRange, summarize, weekStreak, type SessionFact } from './analytics';

export const GOAL_KINDS = [
  'weekly_sessions',
  'weekly_minutes',
  'monthly_sessions',
  'single_distance',
  'exercise_record',
  'body_weight',
  'week_streak',
] as const;
export type GoalKind = (typeof GOAL_KINDS)[number];

export type Goal = {
  id: string;
  kind: GoalKind;
  /** Sessions, seconds, metres, grams or weeks, by kind. */
  targetValue: number;
  activityTypeId: string | null;
  categoryId: string | null;
  exerciseId: string | null;
  startDate: string;
  dueDate: string | null;
  status: 'active' | 'achieved' | 'archived';
};

export type GoalInputs = {
  today: string;
  weekStartsOn: number;
  /** Finished sessions (all of them; scope and dates are applied here). */
  facts: SessionFact[];
  /** Heaviest counted lift of the goal's exercise since its start date, in grams. */
  heaviestLiftG?: number | null;
  /** Body weight measurements in grams, oldest first. */
  bodyWeights?: { localDate: string; valueG: number }[];
  /** Sessions a week that count towards a week streak. */
  weeklyTarget?: number;
};

export type GoalProgress = {
  /** Null when there is nothing to measure yet (e.g. no body weight logged). */
  current: number | null;
  target: number;
  /** 0–1, for a progress bar. */
  fraction: number;
  achieved: boolean;
  /** Past the due date without being achieved. */
  overdue: boolean;
  /** Body weight goals: the weight it started from. */
  baseline?: number | null;
};

const fractionOf = (current: number | null, target: number) =>
  current === null || target <= 0 ? 0 : Math.max(0, Math.min(1, current / target));

/** Progress of one goal, computed from stored data; nothing here is ever saved. */
export function goalProgress(goal: Goal, inputs: GoalInputs): GoalProgress {
  const { today, weekStartsOn } = inputs;
  const scoped = inputs.facts.filter(
    (f) =>
      (goal.activityTypeId === null || f.activityTypeId === goal.activityTypeId) &&
      (goal.categoryId === null || f.categoryId === goal.categoryId),
  );
  const since = scoped.filter((f) => f.localDate >= goal.startDate);
  const target = goal.targetValue;

  let current: number | null;
  let baseline: number | null | undefined;
  let achieved: boolean;
  let fraction: number;

  switch (goal.kind) {
    case 'weekly_sessions':
    case 'weekly_minutes':
    case 'monthly_sessions': {
      const range = periodRange(
        goal.kind === 'monthly_sessions' ? 'month' : 'week',
        today,
        weekStartsOn,
      );
      const s = summarize(scoped, range);
      current = goal.kind === 'weekly_minutes' ? s.activeS : s.sessions;
      achieved = current >= target;
      fraction = fractionOf(current, target);
      break;
    }
    case 'single_distance': {
      const distances = since.map((f) => f.distanceM ?? 0).filter((d) => d > 0);
      current = distances.length ? Math.max(...distances) : null;
      achieved = current !== null && current >= target;
      fraction = fractionOf(current, target);
      break;
    }
    case 'exercise_record': {
      current = inputs.heaviestLiftG ?? null;
      achieved = current !== null && current >= target;
      fraction = fractionOf(current, target);
      break;
    }
    case 'week_streak': {
      current = weekStreak(
        scoped.map((f) => f.localDate),
        today,
        weekStartsOn,
        inputs.weeklyTarget ?? 1,
      );
      achieved = current >= target;
      fraction = fractionOf(current, target);
      break;
    }
    case 'body_weight': {
      const weights = inputs.bodyWeights ?? [];
      const before = weights.filter((w) => w.localDate <= goal.startDate);
      baseline = (before.at(-1) ?? weights[0])?.valueG ?? null;
      current = weights.at(-1)?.valueG ?? null;
      if (current === null || baseline === null) {
        achieved = false;
        fraction = 0;
      } else {
        const lose = target < baseline;
        achieved = lose ? current <= target : current >= target;
        const span = Math.abs(baseline - target);
        const moved = lose ? baseline - current : current - baseline;
        fraction = span === 0 ? 1 : Math.max(0, Math.min(1, moved / span));
      }
      break;
    }
  }

  const overdue = !achieved && goal.dueDate !== null && goal.dueDate < today;
  return { current, target, fraction: achieved ? 1 : fraction, achieved, overdue, baseline };
}
