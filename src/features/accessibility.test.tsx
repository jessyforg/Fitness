/**
 * Accessibility audit (roadmap Phase 8). Every screen is rendered with real data and every
 * control a screen reader announces as pressable must have a name, and be at least 48dp to
 * touch (its own size or its hitSlop). Contrast is enforced by src/design/tokens.test.ts.
 */
import path from 'node:path';

import { renderRouter, screen } from 'expo-router/testing-library';
import { StyleSheet } from 'react-native';

import { generateHistory } from '@/db/testing/generateHistory';
import { createTestDb } from '@/db/testing/createTestDb';
import type { NodeDb } from '@/db/testing/nodeDriver';
import { touchTarget } from '@/design';

import { createGoal } from './goals/goalRepository';
import { addSessionExercise, addSet } from './sessions/sessionDetailRepository';
import { startSession } from './sessions/sessionRepository';

const APP_DIR = path.resolve(__dirname, '../../app');
const NOW = new Date(2026, 10, 20, 18).getTime();

type TestGlobal = { __fittrackTestDb?: NodeDb };
const testGlobal = globalThis as TestGlobal;

type Node = { type: unknown; props: Record<string, unknown>; children: (Node | string)[] };

const ROLES = ['button', 'link', 'checkbox', 'switch', 'tab', 'radio', 'togglebutton'] as const;

function textOf(node: Node | string): string {
  if (typeof node === 'string') return node;
  return node.children.map(textOf).join(' ');
}

function spokenName(node: Node): string {
  const label = node.props.accessibilityLabel ?? node.props['aria-label'];
  return (typeof label === 'string' ? label : textOf(node)).trim();
}

function slop(hitSlop: unknown, side: 'top' | 'bottom' | 'left' | 'right'): number {
  if (typeof hitSlop === 'number') return hitSlop;
  if (hitSlop && typeof hitSlop === 'object') {
    return (hitSlop as Partial<Record<typeof side, number>>)[side] ?? 0;
  }
  return 0;
}

/** Height the control can be touched at, from its style and hitSlop; null if unknown. */
function touchHeight(node: Node): number | null {
  const style = StyleSheet.flatten(node.props.style as never) as Record<string, unknown> | null;
  const own = [style?.minHeight, style?.height].find((v) => typeof v === 'number') as
    number | undefined;
  const extra = slop(node.props.hitSlop, 'top') + slop(node.props.hitSlop, 'bottom');
  if (own === undefined) return null;
  return own + extra;
}

function audit(where: string): string[] {
  const problems: string[] = [];
  for (const role of ROLES) {
    for (const element of screen.queryAllByRole(role) as unknown as Node[]) {
      // Tab bar items (they carry an href) are sized by the tab bar; see design/tabBar.test.ts.
      if (element.props.href !== undefined) continue;
      const name = spokenName(element);
      if (!name) problems.push(`${where}: a ${role} has no spoken name`);
      const height = touchHeight(element);
      if (height === null) {
        problems.push(`${where}: ${role} "${name}" has no minimum size`);
      } else if (height < touchTarget) {
        problems.push(`${where}: ${role} "${name}" is ${height}dp tall (minimum ${touchTarget})`);
      }
    }
  }
  // Anything that handles a tap must also say what it is.
  let pressable = 0;
  const walk = (node: Node | string) => {
    if (typeof node === 'string') return;
    const role = node.props.accessibilityRole ?? node.props.role;
    if (typeof node.props.onClick === 'function') pressable++;
    if (typeof node.props.onClick === 'function' && !role && node.props.href === undefined) {
      problems.push(`${where}: "${spokenName(node)}" can be pressed but has no role`);
    }
    node.children.forEach(walk);
  };
  walk(screen.container as unknown as Node);
  if (pressable === 0) problems.push(`${where}: the audit found nothing pressable`);
  return problems;
}

let db: NodeDb;
let activeId: string;
let completedId: string;

beforeAll(async () => {
  db = await createTestDb();
  await generateHistory(db, { until: '2026-11-19', years: 1 });
  await createGoal(db, { kind: 'weekly_sessions', targetValue: 3, startDate: '2026-11-16' }, NOW);
  completedId = (await db.get<{ id: string }>(
    "SELECT id FROM sessions WHERE status = 'completed' AND title = 'Upper body' ORDER BY started_at DESC",
  ))!.id;
  const active = await startSession(db, {
    activityTypeId: 'builtin:activity:weight-training',
    now: NOW,
  });
  activeId = active.id;
  const se = await addSessionExercise(db, active.id, 'builtin:exercise:barbell-bench-press');
  await addSet(db, se);
}, 60_000);

beforeEach(() => {
  testGlobal.__fittrackTestDb = db;
});
afterAll(() => {
  delete testGlobal.__fittrackTestDb;
  db.close();
});

/** Each screen, and text (or `{ label }`) that shows its data has loaded. */
const ROUTES = (): [string, string, RegExp | string | { label: string }][] => [
  ['Home', '/', 'Recent activity'],
  ['Track', '/track', 'Strength training'],
  ['Insights', '/insights', 'Sessions per week'],
  ['Plans', '/plans', /Programs|Routines/],
  ['Profile', '/profile', 'Name'],
  ['Exercise library', '/library', 'Upper back'],
  ['Exercise detail', '/library/builtin:exercise:barbell-bench-press', /Barbell bench press/],
  ['New exercise', '/library/new', 'Name'],
  ['New activity', '/activity/new', 'Name'],
  ['Active session', `/session/${activeId}`, 'Barbell bench press'],
  ['Finished session', `/session/${completedId}`, /Upper body/],
  ['Add exercise', `/session/add-exercise?sessionId=${activeId}`, { label: 'Search exercises' }],
  ['Program', '/program/builtin:program:5k-preparation', /5K|5 km/i],
  ['Routine', '/routine/builtin:routine:mobility-flow', /Mobility/i],
  ['New routine', '/routine/new', 'Name'],
  ['Goals', '/goals', /a week/],
  ['New goal', '/goals/edit', 'Weeks in a row'],
  ['Body', '/body', 'Save measurement'],
  ['Your data', '/data', /backup/i],
];

test.each(ROUTES().map(([name]) => name))(
  '%s: every control is named and big enough',
  async (name) => {
    const [, url, ready] = ROUTES().find(([n]) => n === name)!;
    await renderRouter(APP_DIR, { initialUrl: url });
    const found =
      typeof ready === 'object' && 'label' in ready
        ? await screen.findAllByLabelText(ready.label, {}, { timeout: 5000 })
        : await screen.findAllByText(ready, {}, { timeout: 5000 });
    expect(found.length).toBeGreaterThan(0);
    expect(audit(name)).toEqual([]);
  },
);
