const MS_PER_MINUTE = 60_000;

function pad(n: number, width = 2): string {
  return String(n).padStart(width, '0');
}

/**
 * Calendar date (YYYY-MM-DD) of an instant in a timezone.
 * `offsetMinutes` follows JavaScript's sign convention (UTC+8 is -480) and defaults to the
 * device's offset at that instant, so stored dates match what the user saw on their calendar.
 */
export function toLocalDate(
  instantMs: number,
  offsetMinutes: number = new Date(instantMs).getTimezoneOffset(),
): string {
  const shifted = new Date(instantMs - offsetMinutes * MS_PER_MINUTE);
  return `${pad(shifted.getUTCFullYear(), 4)}-${pad(shifted.getUTCMonth() + 1)}-${pad(shifted.getUTCDate())}`;
}

const LOCAL_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** True for a real calendar date in YYYY-MM-DD form. */
export function isLocalDate(value: string): boolean {
  const match = LOCAL_DATE.exec(value);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

const DAY_MS = 86_400_000;

function toUtc(localDate: string): number {
  if (!isLocalDate(localDate)) throw new RangeError(`Not a calendar date: ${localDate}`);
  const [y, m, d] = localDate.split('-').map(Number) as [number, number, number];
  return Date.UTC(y, m - 1, d);
}

/** Calendar arithmetic on YYYY-MM-DD dates (no timezone involved). */
export function addDays(localDate: string, days: number): string {
  return toLocalDate(toUtc(localDate) + days * DAY_MS, 0);
}

/** 0 = Sunday … 6 = Saturday. */
export function weekday(localDate: string): number {
  return new Date(toUtc(localDate)).getUTCDay();
}

/** The first Monday strictly after `localDate`. */
export function nextMonday(localDate: string): string {
  const days = (8 - weekday(localDate)) % 7 || 7;
  return addDays(localDate, days);
}

/** First day of a month and of the month after it (exclusive end), as YYYY-MM-DD. `month` is 1–12. */
export function monthRange(year: number, month: number): { start: string; end: string } {
  const next = shiftMonth(year, month, 1);
  return {
    start: `${pad(year, 4)}-${pad(month)}-01`,
    end: `${pad(next.year, 4)}-${pad(next.month)}-01`,
  };
}

/** The month `delta` months away, across year boundaries. */
export function shiftMonth(
  year: number,
  month: number,
  delta: number,
): { year: number; month: number } {
  const index = year * 12 + (month - 1) + delta;
  return { year: Math.floor(index / 12), month: (((index % 12) + 12) % 12) + 1 };
}

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/**
 * "Mon 30 Nov", or "Mon 30 Nov 2025" when `today` is given and falls in another year.
 * Fixed English names so it reads the same on every device.
 */
export function formatDay(localDate: string, today?: string): string {
  const [year, month, day] = localDate.split('-').map(Number) as [number, number, number];
  const text = `${DAY_NAMES[weekday(localDate)]} ${day} ${MONTH_NAMES[month - 1]!.slice(0, 3)}`;
  return today && today.slice(0, 4) !== localDate.slice(0, 4) ? `${text} ${year}` : text;
}

/**
 * A month laid out in Monday-first weeks: each week has 7 cells, a date or null for days
 * outside the month.
 */
export function monthGrid(year: number, month: number): (string | null)[][] {
  const { start, end } = monthRange(year, month);
  const lead = (weekday(start) + 6) % 7;
  const cells: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let d = start; d < end; d = addDays(d, 1)) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

const LONG_DAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

/** "Monday, 23 November": the date line under the Home title. */
export function formatLongDay(localDate: string): string {
  const [, month, day] = localDate.split('-').map(Number) as [number, number, number];
  return `${LONG_DAY_NAMES[weekday(localDate)]}, ${day} ${MONTH_NAMES[month - 1]}`;
}
