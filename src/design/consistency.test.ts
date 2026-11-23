/**
 * Keeps screens visually consistent: icon sizes, pressed and disabled looks and icon-only buttons
 * come from src/design, never from numbers typed into a screen.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '..');

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return sources(full);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [full] : [];
  });
}

const screens = [
  ...sources(path.join(ROOT, 'features')),
  ...sources(path.join(ROOT, 'components')),
];
const rel = (file: string) => path.relative(ROOT, file).replace(/\\/g, '/');

test('icon sizes use the iconSize tokens', () => {
  const offenders = screens.filter((f) => /\bsize=\{\d+\}/.test(readFileSync(f, 'utf8')));
  expect(offenders.map(rel)).toEqual([]);
});

test('pressed and disabled looks use stateOpacity', () => {
  const offenders = screens.filter((f) => /opacity:\s*0?\.\d/.test(readFileSync(f, 'utf8')));
  expect(offenders.map(rel)).toEqual([]);
});

/**
 * Icon-only buttons use IconButton or CheckButton. These files press whole rows, cells or
 * text pills, which are not icon buttons.
 */
const ROW_PRESSABLES = new Set([
  'features/body/ProgressPhotos.tsx', // selectable photo tiles
  'features/catalog/ExerciseFrames.tsx', // the licence credit line
  'features/goals/GoalsScreen.tsx', // goal rows
  'features/insights/HistoryCalendar.tsx', // day cells
  'features/sessions/ActiveSessionBar.tsx', // the bar itself
  'features/sessions/AddExerciseScreen.tsx', // tickable exercise rows
  'features/sessions/StrengthTracker.tsx', // "+30 s" and "Skip" pills on the rest banner
]);

test('no new hand-made pressables outside the shared components', () => {
  const offenders = screens
    .filter((f) => readFileSync(f, 'utf8').includes('<Pressable'))
    .map(rel)
    .filter((f) => !ROW_PRESSABLES.has(f));
  expect(offenders).toEqual([]);
});

/** Light and dark themes switch live, so colours come from useColors() or makeStyles(). */
test('screens take colours from the theme, never a fixed value', () => {
  const offenders = screens.filter((f) => {
    const src = readFileSync(f, 'utf8');
    return /#[0-9a-fA-F]{3,8}\b['"]/.test(src) || /StyleSheet\.create\([^)]*colors\./s.test(src);
  });
  expect(offenders.map(rel)).toEqual([]);
});
