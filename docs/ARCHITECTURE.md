# Architecture

Status: design agreed on 2026-11-17. Implemented so far: project setup, design system and navigation (Phase 2); database, migrations, catalogue, session lifecycle and exercise library (Phase 3). Everything else is design only.

## Approaches considered

| Decision        | Options                                                                                | Chosen                                  | Why                                                                                                      |
| --------------- | -------------------------------------------------------------------------------------- | --------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Database access | Hand-written SQL in typed repositories; Drizzle ORM                                    | Hand-written SQL                        | Fewer dependencies, full control over queries, and the same SQL can run in tests on a Node SQLite engine |
| Charts          | `react-native-gifted-charts`; Victory Native (Skia)                                    | `react-native-gifted-charts`            | Works in Expo Go with light dependencies. Wrapped in our own components so it can be replaced            |
| Activity model  | One table per activity; one generic JSON blob; shared session plus typed detail tables | Shared session plus typed detail tables | Common queries stay simple, each activity keeps validated columns, and new categories add little         |
| Tracking phase  | One large phase; split in two                                                          | Split (4a, 4b)                          | Gets the two most-used trackers solid before widening                                                    |

## Dependencies

Specified by the owner: React Native, Expo, TypeScript, Expo Router, Expo SQLite, Zustand, Lucide React Native, Expo Notifications.

Added, with reasons:

| Package                                                    | Reason                  |
| ---------------------------------------------------------- | ----------------------- |
| `react-native-gifted-charts`, `react-native-svg`           | Analytics charts        |
| `expo-file-system`, `expo-sharing`, `expo-document-picker` | Export, backup, restore |
| `expo-crypto`                                              | UUID generation         |
| `jest-expo`, `@testing-library/react-native`               | Tests                   |
| ESLint (Expo config), Prettier                             | Linting and formatting  |

**Installed in Phase 2:** Expo SDK 58 (React Native 0.88, React 19.3, TypeScript 6), Expo Router 58, Lucide, `react-native-svg`, Zustand, Jest 30 with `jest-expo`, React Native Testing Library 14 (+ `test-renderer` 1.3), ESLint 9 with `eslint-config-expo`, Prettier, `@types/node`. **Added in Phase 3:** `expo-sqlite`, `expo-crypto`, and `expo-asset` (required by `expo-sqlite`). **Phase 5 follow-up (owner approved 2026-11-20):** `expo-keep-awake`, so the interval timer keeps the screen on while running (Android pauses JavaScript timers when the screen sleeps). **Phase 6b (owner approved 2026-11-20):** `react-native-gifted-charts` 1.4.81 and its required gradient peer `expo-linear-gradient` (the library throws at load without one; it is an Expo SDK module included in Expo Go). **Phase 7 (owner approved 2026-11-20):** `expo-file-system`, `expo-sharing` (adds its config plugin) and `expo-document-picker` for backup, restore and CSV export. `zod` was planned but not added: the owner chose a hand-written, tested backup check. **Phase 9 (owner approved 2026-11-20):** `expo-splash-screen` (launch screen in the standalone build) and `expo-system-ui` (applies the dark root background and style outside Expo Go). **Phase 10 (owner approved 2026-11-23):** `expo-font` and `@expo-google-fonts/barlow-semi-condensed` (SIL OFL 1.1; only the 600 and 700 weights are imported) for titles and numbers, per [DESIGN.md](DESIGN.md); `expo-notifications` (local notifications only, for the rest-ends alert; works in Expo Go) and `expo-image-picker` (progress photos; its config plugin blocks the microphone permission). **Phase 3.5:** no new packages. The image converter `sharp` is used only by `scripts/import-workout-guide.mjs` and installed with `npm install --no-save sharp`. The other packages listed above arrive with the phase that needs them. The app stays Expo Go compatible throughout the MVP: no custom native code.

**Typography:** Barlow Semi Condensed for titles and figures, the platform system font (Roboto on Android) for body text. See [DESIGN.md](DESIGN.md).

**Theme:** `src/design/theme.tsx`. `useColors()` and `makeStyles((c) => …)` give components the active palette; both schemes' stylesheets are built once at load. The user's choice (System, Light, Dark) is the `theme` row of `app_settings`, applied by `AppTheme` in `src/features/profile`.

## Layers

```text
app/ (routes)  →  features (screens, hooks, repositories)  →  domain (pure logic)
                                   ↓
                              db (driver, migrations, seed)
```

Rules:

- `app/` contains routing only. Each route file renders a screen from a feature.
- Screens and components call hooks. Hooks call repositories and domain functions.
- Repositories are the only code that runs SQL. They return typed domain objects.
- `domain/` is pure TypeScript with no React, Expo or database imports.
- Features may import `domain`, `db`, `design`, `components`, `state` and `lib`. Features do not import each other's internals; shared needs move down into `domain` or `components`.

## Folder structure

```text
app/
  _layout.tsx                 root providers, database bootstrap
  (tabs)/                     home, plans, track, insights, profile
  session/[id].tsx            active tracker (full screen)
  history/[id].tsx            session detail and edit
  exercise/[id].tsx           exercise detail and history
  program/[id].tsx, routine/[id].tsx, library/…
src/
  design/                     tokens, theme, primitives (Text, Button, Card, NumberField…)
  components/                 shared composites (charts, EmptyState, ActiveSessionBar…)
  db/                         driver interface, Expo driver, migrations/, seed/, transactions
  domain/                     types and pure logic: units, pace, volume, records, streaks, dates
  features/
    catalog/                  library, custom exercises and activity types
    sessions/                 shared session lifecycle and repository
    tracking/
      strength/ cardio/ interval/ mobility/ general/
    plans/                    programs, routines, scheduling
    analytics/                queries and chart view-models
    history/
    goals/
    profile/
    data/                     export, backup, restore
  state/                      Zustand stores
  lib/                        ids, formatting, small utilities
```

## Activity domain model

Every recorded activity is a **session**. A session has an **activity type** (Running, Weight Training, Yoga…), which belongs to a **category**. Each category declares a **tracking mode**:

| Tracking mode | Used by                                 | Data beyond the shared session                      |
| ------------- | --------------------------------------- | --------------------------------------------------- |
| `strength`    | Strength, bodyweight and calisthenics   | Session exercises and sets                          |
| `cardio`      | Running, walking, cycling, other cardio | Cardio details                                      |
| `interval`    | HIIT, circuits                          | Interval details, plus exercises and sets per round |
| `mobility`    | Yoga, mobility, flexibility             | Exercises or poses with hold times                  |
| `general`     | Sports and other                        | Optional cardio details and custom metrics          |

A tracker registry maps each tracking mode to its tracking screen and its summary view. Adding a category that fits an existing mode is a data change only. Adding a new mode means one detail table (if needed), one tracker and one registry entry; no other tracker changes.

Session lifecycle, shared by all modes: start → incremental saves → finish (or discard) → post-finish record calculation.

## State management

- SQLite is the single source of truth.
- Zustand holds: active session id, in-progress UI state (rest timer target time, expanded rows), and cached preferences such as units.
- Screens read data through hooks that query repositories and re-query when a relevant write happens (a simple per-table change notifier in `db/`).
- No server-state library; the database is local and queries are fast.

## Database access (implemented in Phase 3)

- `src/db/driver.ts` defines `Db`: `run`, `get`, `all`, `exec`, `transaction`. Repositories only ever see this.
- `src/db/serialDb.ts` turns a raw SQLite binding into a `Db` over **one connection** with every operation queued in order. A transaction holds the queue until it commits or rolls back, so unrelated work can never land inside it. Inside a transaction, always use the `tx` handle: calling the outer `db` there would wait on itself forever.
- `expoDriver.ts` (device) and `testing/nodeDriver.ts` (tests, `node:sqlite`) are thin adapters over `createSerialDb`, so tests run the app's real queueing, transaction and SQL code. `expo-sqlite`'s own exclusive transactions are deliberately not used: they open a second connection where foreign keys are not enforced.
- `migrate.ts` applies numbered migrations; each migration and its `PRAGMA user_version` bump commit together.
- `DatabaseProvider` opens and migrates the database at startup, with a loading state and an error state that offers a retry.
- `changes.ts`: repositories call `notifyChange([...tables])` after a committed write; `useQuery(load, deps, tables)` re-runs when one of its tables changes.
- User-created ids come from `src/lib/ids.ts` (`expo-crypto` UUID v4).

## History and records (Phase 6a)

- `src/domain/records.ts` computes the record timeline from a chronological list of performances (`recordsFromSets`, `recordsFromCardio`) and picks a session's best set (`bestSet`). Weight records count completed working sets with lifted (external) weight and logged reps only.
- `src/features/sessions/recordRepository.ts`: `rebuildRecords(tx, { exerciseIds, activityTypeIds })` deletes and re-derives `personal_records` for exactly what a write touched, inside that write's transaction. `finishSession`, any edit to a finished session and `deleteSessionFromHistory` call it, so records never disagree with history.
- Finished sessions accept the same detail writes as in-progress ones (`requireEditable`); discarded sessions accept none. Interval timer controls stay in-progress only, so editing an interval session changes its duration, effort and notes (`SessionEditor` in `trackers.tsx`).
- "Delete from history" marks a finished session `discarded` (nothing is hard-deleted) and turns a planned day it completed back into a planned one.
- `src/features/insights/historyRepository.ts`: `listHistory` (search on title and notes, category, day, newest first), `historyMonth`, `historyCategories`, `exerciseHistory`. The Insights tab opens on History (list or Monday-first calendar); the exercise page shows `ExerciseProgress` (current records, recent sessions).

## Analytics, goals and body (Phase 6b)

- `src/domain/analytics.ts` (periods, summaries, weekly counts, category split, day and week streaks, completion rate), `src/domain/goals.ts` (`goalProgress`) and `src/domain/body.ts` (body units and plausible ranges) hold every calculation; repositories only fetch rows.
- `src/features/insights/analyticsRepository.ts` (session facts, strength and cardio series, logged exercises, scheduled activities), `src/features/goals/goalRepository.ts` (create, edit, archive, `activeGoalProgress`), `src/features/body/bodyRepository.ts`.
- Goal progress is computed on read and never stored, so editing or deleting a session updates it. `goals.status` uses `active` and `archived`.
- `src/components/ChartCard.tsx` wraps the chart library: one series in the accent colour, one y-axis, an accessibility summary and a "Show values" list. Animations are off.
- Insights opens on Progress (`ProgressView`); History and Calendar are the other two views. Home shows `Dashboard` once there is history. Profile links to Goals (`/goals`) and Body measurements (`/body`).

## Plans (Phase 5)

- `src/features/plans`: `routineRepository` (routines and items; built-ins are read-only, used routines are archived), `programRepository` (list, adopt, stop), `scheduleRepository` (schedule, list, start from a routine or planned day).
- Starting from a routine copies names and targets into the session in one transaction, so editing or deleting the routine later never changes history.
- The Plans tab has Programs and My routines; Home shows `TodayCard`.

## Session tracking (Phase 4a)

- `src/features/sessions/trackers.tsx` maps each tracking mode to a tracker component: strength → `StrengthTracker`, cardio → `CardioTracker`, interval → `IntervalTracker` (Phase 4b), mobility → `MobilityTracker` (reuses `ExerciseCard`), general → `SimpleTracker` with a results card. A new mode adds one entry.
- Every field writes through `sessionDetailRepository` as it changes (one short transaction per edit); in-progress and finished sessions accept writes, discarded ones do not.
- Timers (elapsed, rest) are computed from stored timestamps and `useNow()`, so they are correct after the app was closed.
- `ActiveSessionBar` is rendered above `BottomTabBar` through the tabs' custom `tabBar`; Home shows `ActiveSessionCard` (resume, finish, discard).

## Exercise illustrations (Phase 3.5)

- Drawings come from `bryllim/workout-guide` (CC BY-SA 4.0). `scripts/import-workout-guide.mjs` converts the frames listed in `assets/exercises/workout-guide/slugs.txt` to 256 px WebP (4.3 MB for 867 frames) and regenerates `src/features/catalog/exerciseMedia.generated.ts`, a static `require()` map, which Metro needs to bundle images.
- `exerciseFrames(mediaUri)` resolves `workout-guide:<slug>` to three frames, or `null`.
- The licence requires a credit in a reasonable place: the last line of the Exercise library names the creator and source, says the drawings were resized, and links the licence (`DrawingCreditLine`). The owner chose this over a credits screen (2026-11-18). Keep it if the library changes.

## Persistence and reliability

- WAL mode, foreign keys on.
- Every logged set or field change in an active session is written immediately.
- Only one session may be in progress, enforced by a unique index.
- On launch, an in-progress session triggers a resume, finish or discard prompt.
- Timers are derived from stored timestamps, never from in-memory counters, so they survive the app being killed.
- Multi-row operations (finish session, adopt program, restore backup) run in transactions.
- Migrations are numbered, forward-only, and tracked with `PRAGMA user_version`.

## Units and time

- Canonical storage: grams, metres, seconds, as integers. Conversion happens at the input and display edges only.
- Instants are UTC epoch milliseconds. Dated records also carry a `local_date` captured when they were made, so the calendar and streaks do not shift when the device timezone changes.

## Design system

- Tokens: colour (dark-first, with a light theme possible later), spacing scale, radii, typography scale, minimum touch target of 48 dp.
- Primitives built once and used everywhere: text styles, buttons, cards, list rows, numeric input with steppers, chips, sheets, confirmation dialog, empty, loading and error states.
- Chart wrappers apply the tokens so every chart looks the same.

## Backup format

A single JSON file: `{ app: 'galaw', format: 1, schemaVersion, exportedAt, tables }`, where `tables` holds every row of every table (built-ins included, so references always resolve). Backups made before the rename carry `app: 'fittrack'` and are accepted too.

- `src/domain/backup.ts` (`checkBackup`) validates the whole file before anything is written: JSON, app marker, format, schema version (newer versions are refused; older ones down to version 7, the first with backups, are accepted), and for a current-version file every table present and only known tables and columns; values must be scalars.
- `src/features/data/dataRepository.ts` restores inside one transaction with foreign keys deferred: it drops every table, runs the migrations up to the backup's version, empties the tables (children first), inserts the backup (parents first) and then runs the remaining migrations, so an older backup is upgraded exactly as the phone that made it would have been. A table the backup's version never had, or any constraint failure, rolls everything back and the existing data stays untouched. Reset drops every table and re-runs the migrations in one transaction.
- CSV export (`src/domain/csv.ts`): sessions, sets and body measurements, one file each, in the user's units with the unit in the header.
- `src/features/data/files.ts` is the only module that uses the file system: it writes to the app cache and opens the share sheet, and reads a picked file. Tests mock it.
- The Your data screen (`/data`, from Profile) holds backup, restore, CSV export and reset. Reset needs the word RESET and a second confirmation.

## Future cloud sync

Not built. The design keeps it possible: UUID primary keys, `updated_at` on mutable rows, and archive-rather-than-delete.

## Risks

| Risk                                       | Mitigation                                                                                                                  |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| Large MVP scope                            | Phased delivery with approval gates; tracking split into 4a and 4b                                                          |
| `expo-sqlite` cannot run under Jest        | Repositories use a thin driver interface; tests run the same SQL on a Node SQLite engine; manual on-device check each phase |
| iOS unverified                             | Avoid platform-specific code; verify during public-release preparation                                                      |
| Notification limits in Expo Go on Android  | Rest timers work without notifications; notifications are an enhancement                                                    |
| Chart library limits or abandonment        | All charts go through our wrapper components                                                                                |
| Steps and heart rate have no sensor source | Manual entry only in the MVP                                                                                                |
