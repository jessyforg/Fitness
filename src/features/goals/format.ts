import type { GoalKind, GoalProgress } from '@/domain/goals';
import {
  formatNumber,
  formatWeight,
  fromGrams,
  fromMetres,
  toGrams,
  toMetres,
  type DistanceUnit,
  type WeightUnit,
} from '@/domain/units';

import type { GoalWithName } from './goalRepository';

export type Units = { weight: WeightUnit; distance: DistanceUnit };

export const GOAL_KIND_LABELS: Record<GoalKind, string> = {
  weekly_sessions: 'Sessions a week',
  weekly_minutes: 'Active minutes a week',
  monthly_sessions: 'Sessions a month',
  single_distance: 'Distance in one session',
  exercise_record: 'Lift a weight',
  body_weight: 'Body weight',
  week_streak: 'Weeks in a row',
};

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The goal's value in the user's units ("5 km", "100 kg", "150 min", "4 sessions"). */
export function goalValue(kind: GoalKind, value: number, units: Units): string {
  switch (kind) {
    case 'weekly_sessions':
    case 'monthly_sessions':
      return plural(value, 'session', 'sessions');
    case 'weekly_minutes':
      return `${formatNumber(value / 60, 0)} min`;
    case 'single_distance':
      return `${formatNumber(fromMetres(value, units.distance), 2)} ${units.distance}`;
    case 'exercise_record':
    case 'body_weight':
      return formatWeight(value, units.weight);
    case 'week_streak':
      return plural(value, 'week', 'weeks');
  }
}

/** "4 sessions a week · Running", "Barbell bench press: 100 kg", "Body weight 75 kg". */
export function goalTitle(goal: GoalWithName, units: Units): string {
  const target = goalValue(goal.kind, goal.targetValue, units);
  const scope = goal.scopeName ? ` · ${goal.scopeName}` : '';
  switch (goal.kind) {
    case 'weekly_sessions':
    case 'weekly_minutes':
      return `${target} a week${scope}`;
    case 'monthly_sessions':
      return `${target} a month${scope}`;
    case 'single_distance':
      return `${target} in one session${scope}`;
    case 'exercise_record':
      return `${goal.scopeName ?? 'Lift'}: ${target}`;
    case 'body_weight':
      return `Body weight ${target}`;
    case 'week_streak':
      return `${target} in a row with a session`;
  }
}

/** Where it stands now, in words. */
export function progressText(goal: GoalWithName, progress: GoalProgress, units: Units): string {
  const { current } = progress;
  switch (goal.kind) {
    case 'weekly_sessions':
    case 'weekly_minutes':
      return `${current === null ? 0 : goalValue(goal.kind, current, units)} this week`;
    case 'monthly_sessions':
      return `${goalValue(goal.kind, current ?? 0, units)} this month`;
    case 'single_distance':
      return current === null
        ? 'No distance logged since the start'
        : `Longest so far: ${goalValue(goal.kind, current, units)}`;
    case 'exercise_record':
      return current === null
        ? 'Not lifted since the start'
        : `Heaviest so far: ${goalValue(goal.kind, current, units)}`;
    case 'body_weight':
      return current === null
        ? 'Log your body weight to track this'
        : `Now ${formatWeight(current, units.weight)}${
            progress.baseline != null
              ? `, from ${formatWeight(progress.baseline, units.weight)}`
              : ''
          }`;
    case 'week_streak':
      return `Current: ${plural(current ?? 0, 'week', 'weeks')}`;
  }
}

/** Minutes are entered, seconds stored; distances in km/mi, metres stored; weights grams. */
export function fromEntered(kind: GoalKind, entered: number, units: Units): number {
  switch (kind) {
    case 'weekly_minutes':
      return Math.round(entered * 60);
    case 'single_distance':
      return toMetres(entered, units.distance);
    case 'exercise_record':
    case 'body_weight':
      return toGrams(entered, units.weight);
    default:
      return Math.round(entered);
  }
}

export function toEntered(kind: GoalKind, stored: number, units: Units): number {
  switch (kind) {
    case 'weekly_minutes':
      return stored / 60;
    case 'single_distance':
      return Math.round(fromMetres(stored, units.distance) * 100) / 100;
    case 'exercise_record':
    case 'body_weight':
      return Math.round(fromGrams(stored, units.weight) * 100) / 100;
    default:
      return stored;
  }
}

export function enteredUnit(kind: GoalKind, units: Units): string | undefined {
  switch (kind) {
    case 'weekly_minutes':
      return 'min';
    case 'single_distance':
      return units.distance;
    case 'exercise_record':
    case 'body_weight':
      return units.weight;
    case 'week_streak':
      return 'weeks';
    default:
      return 'sessions';
  }
}
