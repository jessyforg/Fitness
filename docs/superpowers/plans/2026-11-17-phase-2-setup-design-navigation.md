# Phase 2 — Setup, Design System, Navigation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A running FitTrack app shell on Android (Expo Go) with strict TypeScript, lint, tests, shared design tokens and primitives, and the five-tab navigation showing honest empty states.

**Architecture:** Expo SDK 58 managed app with Expo Router (file routes in `app/`, thin route files rendering screens from `src/features/*`). All visual values come from `src/design/tokens.ts`; screens use only primitives from `src/design` and composites from `src/components`. No database or domain logic in this phase.

**Tech Stack:** Expo SDK 58 (`expo@58.0.x`), React Native, TypeScript strict, Expo Router, Lucide React Native (+ `react-native-svg`), Zustand (installed, not yet used beyond a placeholder-free setup), jest-expo, @testing-library/react-native, ESLint (eslint-config-expo flat config), Prettier.

**Spec:** [docs/ARCHITECTURE.md](../../ARCHITECTURE.md), [docs/DEVELOPMENT_ROADMAP.md](../../DEVELOPMENT_ROADMAP.md) (Phase 2), [docs/PRODUCT_REQUIREMENTS.md](../../PRODUCT_REQUIREMENTS.md) (Navigation, UI and UX), [CLAUDE.md](../../../CLAUDE.md).

## Global Constraints

- Install Expo-managed packages with `npx expo install <pkg>` so versions match SDK 58. No custom native code; must run in Expo Go.
- `tsconfig.json`: extends `expo/tsconfig.base`, `"strict": true`, plus `noUncheckedIndexedAccess`, `noImplicitOverride`, `noFallthroughCasesInSwitch`, `exactOptionalPropertyTypes: false`.
- Path alias `@/*` → `src/*` (tsconfig `paths`, and Jest `moduleNameMapper`).
- No hardcoded colours, spacing or font sizes outside `src/design/tokens.ts`.
- Minimum touch target 48 dp on every pressable.
- No fake statistics: tabs show empty states, not sample numbers.
- App is dark-first: `app.json` `userInterfaceStyle: "dark"`; status bar light.
- Typography uses the platform system font (Roboto on Android). No font package in this phase (avoids a dependency; revisit in Phase 9 polish).
- Do not install `expo-sqlite`, chart, zod, file-system or notification packages yet (later phases).
- Commits are local only (no push). The owner approved following the developer's recommendations, which include a commit per task.

## Review Focus

1. **Comma decimal input** (`"62,5"` on Android keyboards in many locales) → NumberField accepts it as 62.5. Test in Task 3.
2. **Garbage or partial number input** (`"abc"`, `"1.2.3"`, `"."`, `""`) → field keeps the text, reports `null`, never `NaN`. Test in Task 3.
3. **Stepper at bounds** (tap − at `min`, + at `max`) → value clamps, no overshoot, button announces disabled. Test in Task 3.
4. **Large system font scale** (Android font size at max) → tab labels and buttons don't clip; buttons grow vertically rather than truncating. Manual check in Task 5.
5. **Destructive confirm dismissed by back button / backdrop** → treated as cancel, `onConfirm` not called. Test in Task 3.

---

## File structure

```
app.json, package.json, tsconfig.json, babel.config.js (only if template needs it)
eslint.config.js, .prettierrc, jest.config.js, jest.setup.ts
app/
  _layout.tsx                    Stack root; status bar; theme background
  (tabs)/_layout.tsx             five tabs, Lucide icons
  (tabs)/index.tsx               → HomeScreen
  (tabs)/plans.tsx               → PlansScreen
  (tabs)/track.tsx               → TrackScreen
  (tabs)/insights.tsx            → InsightsScreen
  (tabs)/profile.tsx             → ProfileScreen
  dev/gallery.tsx                → GalleryScreen (dev only)
src/
  design/tokens.ts               colours, spacing, radii, typography, touch target
  design/Text.tsx, Button.tsx, Card.tsx, Screen.tsx, ListRow.tsx, Chip.tsx,
         NumberField.tsx, ConfirmDialog.tsx, index.ts
  components/EmptyState.tsx, LoadingState.tsx, ErrorState.tsx, index.ts
  features/home/HomeScreen.tsx
  features/plans/PlansScreen.tsx
  features/track/TrackScreen.tsx
  features/insights/InsightsScreen.tsx
  features/profile/ProfileScreen.tsx
  features/dev/GalleryScreen.tsx
  lib/parseDecimal.ts, lib/contrast.ts
  domain/, db/, state/           created empty with .gitkeep (filled in later phases)
__tests__ mirror: tests live next to code as *.test.ts(x)
```

---

### Task 1: Scaffold, tooling and scripts

**Files:**

- Create: everything the `blank-typescript` template produces, then `app/` routes stub, `eslint.config.js`, `.prettierrc`, `jest.config.js`, `jest.setup.ts`, `src/lib/sanity.test.ts`
- Modify: `package.json` (scripts, `main`), `app.json`, `tsconfig.json`, `.gitignore`
- Preserve untouched: `README.md`, `CLAUDE.md`, `docs/`

**Interfaces:**

- Produces: npm scripts `start`, `android`, `typecheck` (`tsc --noEmit`), `lint` (`expo lint`), `format` (`prettier --write .`), `test` (`jest`); alias `@/`.

- [ ] **Step 1: Scaffold in the scratchpad** (the repo is non-empty, so `create-expo-app` cannot target it directly)

Run: `npx create-expo-app@latest <scratchpad>/fittrack --template blank-typescript --no-install`
Then copy all files except `.git` and `README.md` into the repo root, and run `npm install`.
Expected: `package.json` has `expo` `~58.0.x`.

- [ ] **Step 2: Add Expo Router and core deps**

Run: `npx expo install expo-router react-native-safe-area-context react-native-screens expo-linking expo-constants expo-status-bar react-native-svg lucide-react-native zustand`
Set `package.json` `"main": "expo-router/entry"`; delete the template `App.tsx` and `index.ts`.
`app.json`: `name: "FitTrack"`, `slug: "fittrack"`, `scheme: "fittrack"`, `userInterfaceStyle: "dark"`, `android.package: "com.fittrack.app"`, `plugins: ["expo-router"]`, `experiments.typedRoutes: true`, splash/background colour = `colors.bg` from Task 2 (`#0B0D10`).

- [ ] **Step 3: Tooling**

Run: `npx expo lint` (generates `eslint.config.js` with eslint-config-expo), then `npm i -D prettier eslint-config-prettier jest-expo @testing-library/react-native @types/jest`.
Add `eslint-config-prettier` as the last entry in the flat config. `.prettierrc`: `{ "singleQuote": true, "trailingComma": "all", "printWidth": 100 }`.
`jest.config.js`: `preset: 'jest-expo'`, `moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' }`, `setupFilesAfterEnv: ['<rootDir>/jest.setup.ts']`.
`tsconfig.json`: the Global Constraints flags and `paths`.

- [ ] **Step 4: Sanity test**

`src/lib/sanity.test.ts`: `test('jest runs', () => expect(1 + 1).toBe(2))`.

- [ ] **Step 5: Minimal routes so the app boots**

`app/_layout.tsx` returns `<Stack screenOptions={{ headerShown: false }} />`; `app/(tabs)/_layout.tsx` returns `<Tabs />`; `app/(tabs)/index.tsx` renders a plain `Text` "FitTrack". (Replaced in Task 4.)

- [ ] **Step 6: Verify**

Run: `npm run typecheck; npm run lint; npm test`
Expected: all three exit 0; Jest reports 1 passed.
Run: `npx expo start` and open in Expo Go on the Android phone. Expected: "FitTrack" on a dark background.

- [ ] **Step 7: Commit** (only once the owner approves committing)

`git add -A; git commit -m "chore: scaffold Expo SDK 58 app with router, strict TS, lint and tests"`

---

### Task 2: Design tokens and contrast check

**Files:**

- Create: `src/design/tokens.ts`, `src/lib/contrast.ts`, `src/lib/contrast.test.ts`, `src/design/tokens.test.ts`

**Interfaces:**

- Produces:
  - `contrastRatio(fg: string, bg: string): number` — WCAG 2.x relative-luminance ratio for `#RRGGBB`; throws on other formats.
  - `export const colors`, `spacing`, `radii`, `typography`, `touchTarget` (all `as const`), and `export type TextVariant = keyof typeof typography`, `ColorToken = keyof typeof colors`.

Token values (decided here):

| Token                               | Value                                                                                                                                                            |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| colors.bg                           | `#0B0D10`                                                                                                                                                        |
| colors.surface                      | `#14171C`                                                                                                                                                        |
| colors.surfaceRaised                | `#1B1F26`                                                                                                                                                        |
| colors.border                       | `#262B33`                                                                                                                                                        |
| colors.textPrimary                  | `#F2F4F7`                                                                                                                                                        |
| colors.textSecondary                | `#A3ABB8`                                                                                                                                                        |
| colors.textMuted                    | `#7D8593`                                                                                                                                                        |
| colors.accent                       | `#B8F34A`                                                                                                                                                        |
| colors.onAccent                     | `#0B0D10`                                                                                                                                                        |
| colors.danger                       | `#F87171`                                                                                                                                                        |
| colors.warning                      | `#FBBF24`                                                                                                                                                        |
| colors.success                      | `#4ADE80`                                                                                                                                                        |
| colors.info                         | `#60A5FA`                                                                                                                                                        |
| spacing                             | `xs 4, sm 8, md 12, lg 16, xl 24, xxl 32`                                                                                                                        |
| radii                               | `sm 8, md 12, lg 16, pill 999`                                                                                                                                   |
| typography (size/lineHeight/weight) | `display 32/40/700, title 22/28/600, heading 17/24/600, body 15/22/400, label 13/18/500, caption 12/16/400, numeric 28/34/600 with fontVariant ['tabular-nums']` |
| touchTarget                         | `48`                                                                                                                                                             |

- [ ] **Step 1: Failing tests**

```ts
// contrast.test.ts
expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 1);
expect(contrastRatio('#FFFFFF', '#FFFFFF')).toBeCloseTo(1, 5);
expect(() => contrastRatio('red', '#000000')).toThrow();

// tokens.test.ts — accessible contrast pairs
for (const bg of [colors.bg, colors.surface, colors.surfaceRaised]) {
  expect(contrastRatio(colors.textPrimary, bg)).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(colors.textSecondary, bg)).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(colors.textMuted, bg)).toBeGreaterThanOrEqual(3);
  expect(contrastRatio(colors.danger, bg)).toBeGreaterThanOrEqual(4.5);
}
expect(contrastRatio(colors.onAccent, colors.accent)).toBeGreaterThanOrEqual(4.5);
expect(touchTarget).toBeGreaterThanOrEqual(48);
```

- [ ] **Step 2:** Run `npx jest src/lib src/design/tokens.test.ts` → FAIL (modules missing).
- [ ] **Step 3:** Implement `contrast.ts` and `tokens.ts` with the values above. If a contrast assertion fails, adjust only the failing colour's lightness and record the new value in this table.
- [ ] **Step 4:** Re-run → PASS.
- [ ] **Step 5: Commit** `feat(design): add design tokens with contrast tests`

---

### Task 3: Primitives and state components

**Files:**

- Create: `src/design/{Text,Button,Card,Screen,ListRow,Chip,NumberField,ConfirmDialog,index}.tsx|ts`, `src/components/{EmptyState,LoadingState,ErrorState,index}.tsx|ts`, `src/lib/parseDecimal.ts`, tests: `src/lib/parseDecimal.test.ts`, `src/design/NumberField.test.tsx`, `src/design/Button.test.tsx`, `src/design/ConfirmDialog.test.tsx`, `src/components/EmptyState.test.tsx`

**Interfaces:**

- Consumes: tokens from Task 2.
- Produces:
  - `parseDecimal(text: string): number | null` — trims; accepts one `.` or `,` as decimal separator; optional leading `-`; returns `null` for empty or invalid.
  - `<Text variant?: TextVariant color?: ColorToken {...TextProps}>` (default `body`, `textPrimary`).
  - `<Button label: string onPress variant?: 'primary'|'secondary'|'ghost'|'danger' icon?: LucideIcon disabled? loading?>` — `minHeight: touchTarget`, `accessibilityRole="button"`, `accessibilityState={{ disabled, busy: loading }}`, no fixed height (grows with font scale).
  - `<Card padded? = true>` surface + 1px `border` + `radii.lg`.
  - `<Screen title?: string scroll? = true>` safe-area aware, `bg` background, `KeyboardAvoidingView` (behavior `padding` iOS, `height` Android).
  - `<ListRow title subtitle? left?: ReactNode right?: ReactNode onPress?>` min height `touchTarget`.
  - `<Chip label selected? onPress?>` `accessibilityState={{ selected }}`.
  - `<NumberField label value: number | null onChange(v: number | null) step? = 1 min? max? unit? decimals? = 0>` — text input with `keyboardType="decimal-pad"`; −/+ stepper buttons each `touchTarget` square; stepping from `null` starts at `min ?? 0`; clamps to `[min, max]`; rounds to `decimals`; stepper disabled at bound; local text state so partial input like `"62,"` is not wiped.
  - `<ConfirmDialog visible title message confirmLabel destructive? onConfirm onCancel>` — RN `Modal`; `onRequestClose` and backdrop press call `onCancel`.
  - `<EmptyState icon: LucideIcon title message action?: { label: string; onPress(): void }>`, `<LoadingState label?>`, `<ErrorState message onRetry?>`.

- [ ] **Step 1: Failing tests**

```ts
// parseDecimal.test.ts
expect(parseDecimal('62.5')).toBe(62.5);
expect(parseDecimal('62,5')).toBe(62.5);
expect(parseDecimal(' 10 ')).toBe(10);
expect(parseDecimal('-2')).toBe(-2);
for (const bad of ['', ' ', '.', ',', 'abc', '1.2.3', '1,2,3', '1e5', '--1'])
  expect(parseDecimal(bad)).toBeNull();
```

```tsx
// NumberField.test.tsx (RNTL)
// typing '62,5' calls onChange(62.5); typing 'abc' calls onChange(null) and input still shows 'abc'
// value 5, max 5: '+' is disabled (accessibilityState.disabled true) and pressing it does not call onChange
// value 0, min 0: '−' disabled; value null, step 2.5, decimals 1: '+' calls onChange(2.5)
// value 9.9, step 0.1, decimals 1, '+' → onChange(10) (no 10.000000002)

// Button.test.tsx: disabled Button does not fire onPress; has role button
// ConfirmDialog.test.tsx: pressing confirm calls onConfirm once; pressing cancel and firing onRequestClose call onCancel, never onConfirm
// EmptyState.test.tsx: renders title and message; action button calls action.onPress
```

- [ ] **Step 2:** `npx jest src/lib/parseDecimal src/design src/components` → FAIL.
- [ ] **Step 3:** Implement the components listed in Interfaces. Stepper buttons use Lucide `Minus`/`Plus` with `accessibilityLabel` "Decrease {label}" / "Increase {label}".
- [ ] **Step 4:** Re-run → PASS; `npm run typecheck; npm run lint` → exit 0.
- [ ] **Step 5: Commit** `feat(design): add primitives, number field and state components`

---

### Task 4: Five-tab navigation, empty-state screens, dev gallery

**Files:**

- Modify: `app/_layout.tsx`, `app/(tabs)/_layout.tsx`, `app/(tabs)/index.tsx`
- Create: `app/(tabs)/{plans,track,insights,profile}.tsx`, `app/dev/gallery.tsx`, `src/features/{home,plans,track,insights,profile,dev}/*Screen.tsx`, `src/features/navigation.test.tsx`, `src/{domain,db,state}/.gitkeep`

**Interfaces:**

- Consumes: Task 3 primitives.
- Produces: routes `/`, `/plans`, `/track`, `/insights`, `/profile`, `/dev/gallery`. Each route file is one line: `export { default } from '@/features/<x>/<X>Screen';`.

Tabs (order, label, Lucide icon): Home `House`, Plans `CalendarDays`, Track `CirclePlay`, Insights `ChartLine`, Profile `User`. Tab bar: background `surface`, top border `border`, active tint `accent`, inactive `textSecondary`, label `label` typography. Root: `StatusBar style="light"`, Stack `contentStyle.backgroundColor = colors.bg`.

Empty-state copy (exact):

| Screen   | Title                  | Message                                                                  |
| -------- | ---------------------- | ------------------------------------------------------------------------ |
| Home     | Welcome to FitTrack    | Your activity summary will appear here after you log your first session. |
| Plans    | No plans yet           | Built-in programs and your own routines will live here.                  |
| Track    | Ready when you are     | Activity tracking arrives in an upcoming update.                         |
| Insights | Nothing to analyse yet | Charts and history appear once you have logged activities.               |
| Profile  | Your profile           | Goals, units and data settings will be configured here.                  |

Profile also shows, only when `__DEV__`, a `ListRow` "Component gallery" → `router.push('/dev/gallery')`. Gallery renders every primitive and state component in each variant (including a working NumberField with min 0, max 500, step 2.5, decimals 1, unit "kg", and a ConfirmDialog opened by a danger Button).

- [ ] **Step 1: Failing test** using `expo-router/testing-library` `renderRouter`:

```tsx
// navigation.test.tsx
// renderRouter('./app', { initialUrl: '/' }) shows 'Welcome to FitTrack'
// pressing tab 'Insights' shows 'Nothing to analyse yet'; likewise Plans, Track, Profile titles
// no screen text matches /\d+\s*(sessions|min|km|kg)/ (no fake stats)
```

- [ ] **Step 2:** `npx jest src/features/navigation` → FAIL.
- [ ] **Step 3:** Implement the layouts, screens and gallery per the tables above.
- [ ] **Step 4:** Re-run → PASS; full `npm run typecheck; npm run lint; npm test` → exit 0.
- [ ] **Step 5: Commit** `feat(nav): add five-tab navigation, empty states and dev gallery`

---

### Task 5: Device check and documentation

**Files:**

- Modify: `README.md` (Getting started), `CLAUDE.md` (Commands), `docs/ARCHITECTURE.md` (Expo SDK 58 recorded; system-font decision), `docs/FEATURE_STATUS.md`, `docs/DEVELOPMENT_ROADMAP.md` (Phase 2 status)

- [ ] **Step 1: Manual device checklist** on the Android phone in Expo Go, record pass/fail for each:
  1. App opens on dark background with light status bar.
  2. All five tabs switch; Android back from gallery returns to Profile.
  3. Gallery: NumberField accepts `62,5`; −/+ clamp at 0 and 500; keyboard does not cover the field.
  4. ConfirmDialog: back button and backdrop cancel.
  5. Android Settings → font size largest: tab labels and buttons readable, nothing clipped.
- [ ] **Step 2: Docs.** README Getting started: `npm install`, `npx expo start`, scan QR in Expo Go. CLAUDE.md Commands: `npm run typecheck | lint | test | format`, `npx expo start`. FEATURE_STATUS: scaffold, tokens/components, navigation → Tested (automated) or Implemented (device-only items). Roadmap: Phase 2 complete, awaiting review; note any checklist failures as known limitations.
- [ ] **Step 3: Final verification** — `npm run typecheck; npm run lint; npm test`, paste real output into the phase report.
- [ ] **Step 4: Commit** `docs: record Phase 2 results`
