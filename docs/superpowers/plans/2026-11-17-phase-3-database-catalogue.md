# Phase 3 — Database, Catalogue, Shared Activity Infrastructure Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** A migrated, seeded local SQLite database behind typed repositories, the shared session lifecycle (start / resume / finish / discard, one active session), unit and date domain functions, and a browsable, searchable exercise library with custom exercises.

**Architecture:** Repositories take a `Db` (thin async driver interface). The app uses an `expo-sqlite` driver; tests use a `node:sqlite` driver running the same SQL and migrations. Migrations are numbered and tracked with `PRAGMA user_version`. A `DatabaseProvider` opens and migrates the database at startup; screens read through `useQuery`, which re-runs when a repository reports a change to a table it reads.

**Tech Stack:** expo-sqlite (SDK 58), expo-crypto (`randomUUID`), node:sqlite (tests only), Expo Router, RNTL 14.

**Spec:** docs/DATABASE_SCHEMA.md, docs/ARCHITECTURE.md, docs/DEVELOPMENT_ROADMAP.md (Phase 3), docs/PRODUCT_REQUIREMENTS.md (Module C, Reliability), CLAUDE.md.

## Global Constraints

- Canonical storage: grams, metres, seconds as INTEGER; instants UTC epoch ms; `local_date` `YYYY-MM-DD`.
- UI never runs SQL. Only `src/features/*/…Repository.ts` and `src/db` run SQL.
- `src/domain` has no React, Expo or DB imports.
- `node:sqlite` is imported only under `src/db/testing/` (Metro cannot bundle it).
- Every multi-row write runs in `db.transaction`.
- Built-in rows are never modified; custom rows are archived, not deleted, once referenced.
- No fake data: library shows seeded catalogue rows only.

## Decisions made in this plan (deviations from DATABASE_SCHEMA.md, to be recorded there)

| Decision                                                                                               | Why                                                                              |
| ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| Seed ids are readable stable slugs, e.g. `builtin:exercise:barbell-bench-press`; user rows use UUID v4 | Easier to maintain than fixed UUIDs; prefix can never collide with a UUID        |
| `exercises.category_id → activity_categories` (NOT NULL)                                               | The library browses exercises by category (strength, bodyweight, HIIT, mobility) |
| `exercises.instructions` is newline-separated steps                                                    | Simple numbered display; no JSON                                                 |
| Muscle list is a fixed domain enum (`MUSCLES`)                                                         | Filterable, validated, CHECK-free in SQL (validated in domain)                   |
| Starting a session while one is active is rejected (`ActiveSessionError` carrying the active id)       | UI offers resume; prevents duplicates; unique partial index is the backstop      |
| `finishSession` on an already completed session returns it unchanged                                   | Repeated taps never duplicate or overwrite                                       |

## Review Focus

1. **Search text with `%`, `_` or quotes** → treated literally, no SQL error. Test in Task 5.
2. **Duplicate custom exercise name differing only by case/spaces** (" bench press ") → rejected with a field error. Test in Task 5.
3. **App killed mid-session** → reopening the database file finds the same in-progress session. Test in Task 6 (file database closed and reopened).
4. **Migration fails halfway** → database left at the previous version with no partial tables. Test in Task 2.
5. **Database fails to open/migrate at startup** → error state with retry, not a blank or crashing app. Test in Task 7.

---

### Task 1: Units and dates (domain)

**Files:** Create `src/domain/units.ts`, `src/domain/dates.ts`, tests beside them.

**Produces:**

- `GRAMS_PER_KG = 1000`, `GRAMS_PER_LB = 453.59237`, `METRES_PER_KM = 1000`, `METRES_PER_MILE = 1609.344`
- `type WeightUnit = 'kg' | 'lb'`, `type DistanceUnit = 'km' | 'mi'`
- `toGrams(value: number, unit: WeightUnit): number` (rounded integer), `fromGrams(g: number, unit: WeightUnit): number` (unrounded)
- `toMetres(value: number, unit: DistanceUnit): number` (rounded integer), `fromMetres(m: number, unit: DistanceUnit): number`
- `formatWeight(g: number, unit: WeightUnit, decimals = 1): string` → e.g. `"102.5 kg"`, trailing `.0` dropped
- `toLocalDate(instantMs: number, offsetMinutes = new Date(instantMs).getTimezoneOffset()): string` (offset uses JS sign: UTC+8 → -480)
- `isLocalDate(s: string): boolean` (valid calendar date)

Tests: kg and lb entry round-trip at 1 decimal for every 0.5 step 0–1000 (`fromGrams(toGrams(x,u),u).toFixed(1) === x.toFixed(1)`); `toGrams(225,'lb') === 102058`; `toMetres(5,'km') === 5000`; `toMetres(1,'mi') === 1609`; `formatWeight(102500,'kg') === '102.5 kg'`, `formatWeight(100000,'kg') === '100 kg'`; `toLocalDate(Date.UTC(2026,0,1,20,0), -480) === '2026-01-02'`, `toLocalDate(Date.UTC(2026,0,1,2,0), 300) === '2025-12-31'`; `isLocalDate('2026-02-29') === false`, `isLocalDate('2028-02-29') === true`, `isLocalDate('2026-1-1') === false`.

- [ ] Write tests → run → FAIL → implement → PASS → commit `feat(domain): units and local dates`

### Task 2: Driver interface, test driver, migration runner

**Files:** Create `src/db/driver.ts`, `src/db/testing/nodeDriver.ts`, `src/db/migrate.ts`, `src/db/migrate.test.ts`.

**Produces:**

```ts
export type SqlValue = string | number | null;
export interface Db {
  run(sql: string, params?: SqlValue[]): Promise<{ changes: number }>;
  get<T>(sql: string, params?: SqlValue[]): Promise<T | null>;
  all<T>(sql: string, params?: SqlValue[]): Promise<T[]>;
  exec(sql: string): Promise<void>;
  transaction<T>(fn: (tx: Db) => Promise<T>): Promise<T>;
}
export type Migration = { version: number; name: string; up: (db: Db) => Promise<void> };
export function migrate(db: Db, migrations: Migration[]): Promise<number>; // returns final version
export function openNodeDb(path?: string /* default ':memory:' */): Db & { close(): void };
```

- Node driver: `DatabaseSync`; `PRAGMA foreign_keys = ON` on open; rows copied to plain objects; `transaction` = `BEGIN IMMEDIATE`/`COMMIT`/`ROLLBACK` (nested call reuses the outer transaction).
- `migrate`: versions must be strictly increasing from 1 (throw otherwise); each pending migration runs inside one transaction together with `PRAGMA user_version = N`.

Tests: applies pending in order and returns last version; second run is a no-op; failing migration rolls back its own changes and leaves `user_version` at the previous value; rejects non-increasing versions.

- [ ] TDD cycle → commit `feat(db): driver interface, node test driver, migration runner`

### Task 3: Schema migration

**Files:** Create `src/db/migrations/001_initial.ts`, `src/db/migrations/index.ts` (`export const migrations: Migration[]`), `src/db/testing/createTestDb.ts` (`createTestDb(): Promise<Db & {close(): void}>` — memory DB, all migrations), `src/db/schema.test.ts`.

Schema exactly as docs/DATABASE_SCHEMA.md plus the decisions table above: all tables, CHECKs, FKs (`ON DELETE` as documented), the indexes, and the unique partial index `sessions_one_active ON sessions(status) WHERE status = 'in_progress'`.

Tests: all documented tables exist; FK rejects a session with unknown `activity_type_id`; CHECK rejects `status = 'paused'` and negative `duration_s`; second `in_progress` session insert fails; `PRAGMA foreign_keys` is 1.

- [ ] TDD cycle → commit `feat(db): initial schema migration`

### Task 4: Seed catalogue

**Files:** Create `src/domain/catalog.ts` (`MUSCLES`, `EQUIPMENT`, `EXERCISE_MEASURES`, `TRACKING_MODES` as const arrays + types), `src/db/seed/catalog.ts` (typed seed arrays), `src/db/migrations/002_seed_catalogue.ts`, `src/db/seed/catalog.test.ts`.

Content: 7 categories (strength, bodyweight, running_walking, cycling_cardio, hiit, mobility, sports_other) with tracking modes strength, strength, cardio, cardio, interval, mobility, general; ~25 activity types; ~45 exercises across strength, bodyweight, HIIT and mobility, each with description, 2–5 instruction steps, equipment, measure, primary/secondary muscles. Inserted with `INSERT OR IGNORE`.

Tests: unique ids and unique names; every exercise has ≥1 primary muscle, no muscle both primary and secondary, all muscles/equipment/measures from the domain enums, category exists; after migration the DB counts equal the seed array lengths; re-running the seed `up` changes nothing.

- [ ] TDD cycle → commit `feat(db): seed built-in catalogue`

### Task 5: Catalogue repository and exercise validation

**Files:** Create `src/domain/exerciseInput.ts`, `src/features/catalog/types.ts`, `src/features/catalog/catalogRepository.ts`, `src/db/changes.ts`, tests.

**Produces:**

- `type ExerciseInput = { name: string; categoryId: string; equipment: Equipment; measure: ExerciseMeasure; primaryMuscles: Muscle[]; secondaryMuscles: Muscle[]; description?: string }`
- `validateExerciseInput(input): { ok: true; value: ExerciseInput } | { ok: false; errors: Partial<Record<keyof ExerciseInput, string>> }` — trims name (1–60 chars), ≥1 primary, no overlap, description ≤ 500.
- `notifyChange(tables: string[]): void`, `subscribeChanges(listener: (tables: string[]) => void): () => void`
- Repository (all take `db: Db` first): `listCategories`, `listActivityTypes(db, categoryId?)`, `searchExercises(db, { query?, categoryId?, muscle?, equipment? }): ExerciseSummary[]`, `getExercise(db, id): ExerciseDetail | null`, `createCustomExercise(db, input, now): Promise<{ ok: true; id } | { ok: false; errors }>` (also rejects a name equal, case-insensitively after trim, to any non-archived exercise), `archiveExercise(db, id, now)` (built-in → throws), `createCustomActivityType(db, { categoryId, name, supportsDistance }, now)`.
- Types: `ExerciseSummary = { id, name, categoryId, equipment, primaryMuscles: Muscle[], isBuiltin }`; `ExerciseDetail = ExerciseSummary & { description, instructions: string[], measure, secondaryMuscles: Muscle[] }`.

Tests: search by partial name case-insensitive; `%`, `_`, `'` searched literally; filters combine (muscle AND equipment AND category); archived excluded; results sorted by name; detail splits instructions and muscles; create custom persists exercise + muscles in one transaction and notifies `['exercises']`; duplicate name " bench PRESS " rejected; validation errors returned per field; archiving built-in throws.

- [ ] TDD cycle → commit `feat(catalog): repository, validation, change notifications`

### Task 6: Session lifecycle

**Files:** Create `src/features/sessions/types.ts`, `src/features/sessions/sessionRepository.ts`, test.

**Produces:**

- `type Session = { id; activityTypeId; status: 'in_progress' | 'completed' | 'discarded'; title; startedAt; endedAt: number | null; localDate; durationS: number | null; notes: string | null }`
- `class ActiveSessionError extends Error { activeSessionId: string }`
- `startSession(db, { activityTypeId, now, offsetMinutes? }): Promise<Session>` — title = activity type name; `local_date` from `toLocalDate`; throws `ActiveSessionError` if one is active.
- `getActiveSession(db): Promise<Session | null>`, `getSession(db, id)`
- `finishSession(db, id, now): Promise<Session>` — in progress → completed with `ended_at = now`, `duration_s = round((now − started_at)/1000)`; completed → returned unchanged; discarded → throws.
- `discardSession(db, id, now)` — in progress only.
  All writes notify `['sessions']`.

Tests: start → active; second start throws `ActiveSessionError` with the first id and no new row; finish computes duration; finishing twice leaves one completed row with unchanged `ended_at`; discard then start works; session survives closing and reopening a file database (temp file in `os.tmpdir()`); unknown activity type rejected.

- [ ] TDD cycle → commit `feat(sessions): shared session lifecycle`

### Task 7: App database bootstrap

**Files:** Create `src/db/expoDriver.ts` (`openExpoDb(name = 'fittrack.db'): Promise<Db>`: WAL + foreign keys; `transaction` via `withExclusiveTransactionAsync`), `src/db/DatabaseProvider.tsx`, `src/db/useQuery.ts`, `src/db/index.ts`, tests; modify `app/_layout.tsx`.

**Produces:**

- `<DatabaseProvider open?: () => Promise<Db>>` — opens (default `openExpoDb`), runs `migrate(db, migrations)`; shows `LoadingState` "Preparing your data…" then children; on failure shows `ErrorState` with the message and a retry that re-runs open+migrate.
- `useDb(): Db` (throws outside provider)
- `useQuery<T>(load: (db: Db) => Promise<T>, deps: unknown[], tables: string[]): { data: T | undefined; error: Error | null; loading: boolean }` — reloads when `notifyChange` names one of `tables`.

Tests: provider renders children after migration using a node DB; failing `open` shows error state, retry succeeds on second attempt; `useQuery` reloads after `notifyChange(['exercises'])` and ignores unrelated tables.

- [ ] TDD cycle → commit `feat(db): database provider and live queries`

### Task 8: Exercise library screens

**Files:** Create `src/design/TextField.tsx` (+test), `app/library/_layout.tsx`, `app/library/index.tsx`, `app/library/[id].tsx`, `app/library/new.tsx`, `src/features/catalog/LibraryScreen.tsx`, `ExerciseDetailScreen.tsx`, `NewExerciseScreen.tsx`, `src/features/catalog/library.test.tsx`; modify `TrackScreen.tsx`, `PlansScreen.tsx`, `src/domain/catalog.ts` (labels).

- `TextField`: `{ label; value; onChangeText; error?: string; multiline?; placeholder? }`, error announced (`accessibilityHint`/visible text in `danger`).
- Library stack header themed with tokens; titles "Exercise library", "Exercise", "New exercise".
- LibraryScreen: search field; category chips (categories with exercises); equipment and muscle chips (horizontal scroll); results list (`FlatList`, `ListRow` title + "Chest · Barbell" subtitle, "Custom" marker); "New exercise" button; empty result state "No exercises match" with a "Clear filters" action.
- Detail: name, category, equipment, primary and secondary muscle chips, description, numbered instructions; custom only: "Archive exercise" with ConfirmDialog, then back.
- New: name, category (strength/bodyweight/hiit/mobility), equipment, measure, primary and secondary muscle chips (multi-select), description; Save shows field errors; on success `router.replace('/library/<id>')`.
- Track and Plans tabs get a Card row "Exercise library" → `/library`, keeping their empty states.

Tests (renderRouter with an in-memory DB via `wrapper`): library lists seeded exercises; typing "bench" filters; muscle chip filters; no-match state + clear filters; open detail shows instructions; create custom exercise with empty name shows "Enter a name"; valid save navigates to its detail and it appears in the list; archive a custom exercise removes it from the list; Track tab row opens the library.

- [ ] TDD cycle → commit `feat(catalog): exercise library screens`

### Task 9: Docs and verification

Update DATABASE_SCHEMA.md (decisions table), ARCHITECTURE.md (installed packages, driver/test approach, change notifier), TESTING_STRATEGY.md (node:sqlite chosen; Phase 3 device checklist: library browse/search, create custom, kill app and reopen keeps data), FEATURE_STATUS.md, ROADMAP, CLAUDE.md (node:sqlite only in tests; repositories notify changes). Run typecheck, lint, tests, format check, Android export, expo-doctor. Commit `docs: record Phase 3 results`.
