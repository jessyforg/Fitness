import { addDays, monthRange, shiftMonth, weekday } from './dates';

/** One finished session, as analytics needs it. */
export type SessionFact = {
  localDate: string;
  durationS: number | null;
  activityTypeId: string;
  categoryId: string;
  categoryName: string;
  distanceM: number | null;
};

export type DateRange = { start: string; end: string }; // end is exclusive

export type PeriodKind = 'week' | 'month' | 'year';

/** The first day of the week containing `localDate`. `weekStartsOn`: 0 = Sunday … 6 = Saturday. */
export function weekStart(localDate: string, weekStartsOn: number): string {
  return addDays(localDate, -((weekday(localDate) - weekStartsOn + 7) % 7));
}

/** The week, month or year containing `today`, or `offset` periods before (−1) or after it. */
export function periodRange(
  kind: PeriodKind,
  today: string,
  weekStartsOn: number,
  offset = 0,
): DateRange {
  if (kind === 'week') {
    const start = addDays(weekStart(today, weekStartsOn), 7 * offset);
    return { start, end: addDays(start, 7) };
  }
  const year = Number(today.slice(0, 4));
  if (kind === 'year') {
    return { start: `${year + offset}-01-01`, end: `${year + offset + 1}-01-01` };
  }
  const shifted = shiftMonth(year, Number(today.slice(5, 7)), offset);
  return monthRange(shifted.year, shifted.month);
}

const inRange = (date: string, range: DateRange) => date >= range.start && date < range.end;

export type Summary = {
  sessions: number;
  /** Recorded durations added up; sessions without one add nothing. */
  activeS: number;
  distanceM: number;
  activeDays: number;
};

export function summarize(facts: SessionFact[], range: DateRange): Summary {
  const within = facts.filter((f) => inRange(f.localDate, range));
  return {
    sessions: within.length,
    activeS: within.reduce((t, f) => t + (f.durationS ?? 0), 0),
    distanceM: within.reduce((t, f) => t + (f.distanceM ?? 0), 0),
    activeDays: new Set(within.map((f) => f.localDate)).size,
  };
}

export type WeekCount = { weekStart: string; sessions: number; activeS: number };

/** The last `weeks` weeks, oldest first, ending with the current one. Empty weeks count 0. */
export function weeklyCounts(
  facts: SessionFact[],
  today: string,
  weekStartsOn: number,
  weeks: number,
): WeekCount[] {
  const current = weekStart(today, weekStartsOn);
  const result: WeekCount[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const start = addDays(current, -7 * i);
    const s = summarize(facts, { start, end: addDays(start, 7) });
    result.push({ weekStart: start, sessions: s.sessions, activeS: s.activeS });
  }
  return result;
}

export type CategoryShare = { categoryId: string; name: string; sessions: number; activeS: number };

/** Sessions per category, most first (ties by name). */
export function categorySplit(facts: SessionFact[]): CategoryShare[] {
  const map = new Map<string, CategoryShare>();
  for (const f of facts) {
    const entry = map.get(f.categoryId) ?? {
      categoryId: f.categoryId,
      name: f.categoryName,
      sessions: 0,
      activeS: 0,
    };
    entry.sessions += 1;
    entry.activeS += f.durationS ?? 0;
    map.set(f.categoryId, entry);
  }
  return [...map.values()].sort((a, b) => b.sessions - a.sessions || a.name.localeCompare(b.name));
}

/**
 * Consecutive days with a finished session, ending today — or yesterday when nothing has been
 * logged yet today, so the streak is not lost before the day is over.
 */
export function dayStreak(dates: string[], today: string): number {
  const days = new Set(dates);
  let day = days.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (days.has(day)) {
    streak += 1;
    day = addDays(day, -1);
  }
  return streak;
}

/** The longest run of consecutive days ever. */
export function bestDayStreak(dates: string[]): number {
  const days = [...new Set(dates)].sort();
  let best = 0;
  let run = 0;
  for (let i = 0; i < days.length; i++) {
    run = i > 0 && addDays(days[i - 1]!, 1) === days[i] ? run + 1 : 1;
    best = Math.max(best, run);
  }
  return best;
}

/**
 * Consecutive weeks with at least `target` sessions. The current week counts once it is met;
 * until then the streak runs to last week.
 */
export function weekStreak(
  dates: string[],
  today: string,
  weekStartsOn: number,
  target: number,
): number {
  if (dates.length === 0 || target < 1) return 0;
  const perWeek = new Map<string, number>();
  for (const d of dates) {
    const w = weekStart(d, weekStartsOn);
    perWeek.set(w, (perWeek.get(w) ?? 0) + 1);
  }
  const current = weekStart(today, weekStartsOn);
  let week = (perWeek.get(current) ?? 0) >= target ? current : addDays(current, -7);
  let streak = 0;
  while ((perWeek.get(week) ?? 0) >= target) {
    streak += 1;
    week = addDays(week, -7);
  }
  return streak;
}

export type Completion = { completed: number; total: number; rate: number | null };

/** Scheduled activities before today that were completed, out of all scheduled before today. */
export function completionRate(
  scheduled: { localDate: string; status: 'planned' | 'completed' | 'skipped' }[],
  today: string,
): Completion {
  const past = scheduled.filter((s) => s.localDate < today);
  const completed = past.filter((s) => s.status === 'completed').length;
  return { completed, total: past.length, rate: past.length ? completed / past.length : null };
}

export type WeekDay = { date: string; sessions: number; isToday: boolean; isFuture: boolean };

/** The seven days of the week containing `today`, each with its finished-session count. */
export function trainingWeek(facts: SessionFact[], today: string, weekStartsOn: number): WeekDay[] {
  const start = weekStart(today, weekStartsOn);
  const counts = new Map<string, number>();
  for (const f of facts) counts.set(f.localDate, (counts.get(f.localDate) ?? 0) + 1);
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(start, i);
    return {
      date,
      sessions: counts.get(date) ?? 0,
      isToday: date === today,
      isFuture: date > today,
    };
  });
}
