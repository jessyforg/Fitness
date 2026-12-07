# Development roadmap

Each phase ends with a report to the owner and waits for approval before the next begins. Every phase also updates the docs and runs typecheck, lint and tests.

| Phase                                        | Status                       |
| -------------------------------------------- | ---------------------------- |
| 1 Architecture                               | Complete                     |
| 2 Setup, design system, navigation           | Complete                     |
| 3 Database and catalogue                     | Complete                     |
| 3.5 Exercise illustrations, larger catalogue | Complete                     |
| 4a Strength, bodyweight and cardio tracking  | Complete                     |
| 4b HIIT, mobility, sports and other tracking | Complete                     |
| 5 Programs and routines                      | Complete                     |
| 6 History, analytics, records, goals         | Complete                     |
| 7 Profile, settings, export, backup          | Complete                     |
| 8 Testing, optimisation, bug fixing          | Complete                     |
| 9 Personal deployment, release preparation   | Complete                     |
| 10 Hevy-inspired features, redesign          | Built, awaiting phone review |

## Phase 1 — Architecture

- **Objective:** agree requirements, architecture, schema and plan before any code.
- **Tasks:** inspect the repository; evaluate the stack; design the domain model, schema and navigation; write the docs.
- **Acceptance:** the docs in this folder exist and the owner has reviewed them.
- **Limitations:** the schema is a design; details may shift when implemented in Phase 3.

## Phase 2 — Setup, design system, navigation

- **Objective:** a running app shell with the shared visual language.
- **Tasks:** scaffold Expo with strict TypeScript; ESLint, Prettier, Jest; folder structure; design tokens and primitives; five tabs with placeholder screens that use real empty states; component gallery screen for development.
- **Acceptance:** app opens in Expo Go on Android; all five tabs navigate; primitives render in the gallery; typecheck, lint and a sample test pass.
- **Tests:** token and primitive render tests.

## Phase 3 — Database, catalogue, shared activity infrastructure

- **Objective:** the persistence foundation and the library.
- **Tasks:** driver interface and Expo driver; migration runner; full schema; seed catalogue; repositories for catalogue and sessions; session lifecycle service; unit and date domain functions; library screens (browse, search, filter, detail, create custom).
- **Acceptance:** migrations run from an empty database and are repeatable; the seeded catalogue is browsable and searchable; custom exercises persist across restart; the one-active-session rule holds.
- **Tests:** migration tests, repository integration tests, unit conversion tests.

## Phase 3.5 — Exercise illustrations and larger catalogue

Added at the owner's request after Phase 3. Plan: [docs/superpowers/plans/2026-11-18-phase-3-5-exercise-illustrations.md](superpowers/plans/2026-11-18-phase-3-5-exercise-illustrations.md).

- **Objective:** drawings for exercises, a catalogue of 295 exercises, in-app credits.
- **Acceptance:** 289 exercises show three frames and a thumbnail; every new exercise has our own description and instructions; credits screen present; upgrades keep custom exercises.
- **Limitations:** 6 built-in exercises and all custom exercises have no drawing. Muscle and category assignments for the imported exercises were curated by the developer and have not been reviewed by a coach.

## Phase 4a — Strength, bodyweight and cardio tracking

- **Objective:** the two most-used trackers, fully reliable.
- **Tasks:** active-session bar; strength tracker (exercises, sets, reps, weight, rest timer, previous performance); bodyweight support (holds, added weight, assistance); cardio tracker (manual and timed entry, pace and speed); finish, discard and resume flows.
- **Acceptance:** a session logged set by set survives force-closing the app at any point; resume restores it exactly; finishing twice cannot duplicate it; kg and lb entry round-trip exactly; pace and speed are correct.
- **Tests:** session persistence and recovery, volume, pace, speed, conversion, duplicate-action tests.
- **Decide before records ship:** assisted exercises (assisted pull-up, chin-up, dip) store the _assistance_ weight, where less is harder; weighted pull-up, chin-up and dip store the _added_ weight. Weight records and volume must not treat these as ordinary load. Also first: give each transaction its own `tx` handle that stops working after commit, and share one database connection across provider remounts (deferred from the Phase 3 review).

## Phase 4b — HIIT, mobility, sports and other tracking

- **Objective:** the remaining trackers on the same infrastructure.
- **Tasks:** interval tracker with work and rest timer and rounds; mobility tracker; general tracker with custom metrics; custom activity types.
- **Acceptance:** same reliability guarantees as 4a; adding these required no changes to the 4a trackers beyond shared components.
- **Tests:** interval and round logic, custom metric validation.

## Phase 5 — Programs and routines

- **Objective:** planning.
- **Tasks:** seed built-in programs; program browse, filter and detail; adopt as editable copy; routine builder (create, edit, delete, duplicate, reorder, targets); scheduling; start a session from a routine; today's plan on Home.
- **Acceptance:** adopting a program never alters the built-in; editing a routine never alters past sessions; scheduled activities appear on the right day and are marked complete by their session.
- **Tests:** adoption, routine CRUD and reorder, scheduling, history-isolation tests.

## Phase 6 — History, analytics, records, goals

- **Objective:** the insight layer.
- **Tasks:** history list and calendar with search and filters; session detail and edit; personal record engine; activity, strength, cardio, consistency and body analytics with charts; goals and progress; dashboard completed with real data.
- **Acceptance:** every displayed figure matches a hand-checked fixture dataset; editing a session recomputes records; empty and sparse data produce honest states; no cross-activity composite score.
- **Tests:** analytics, streak, record and goal-progress calculations against fixtures.
- **Split:** 6a — history (list, calendar, search, category filter), editing and deleting finished sessions, personal records (plan: `docs/superpowers/plans/2026-11-20-phase-6a-history-records.md`). 6b — charts and analytics, goals, body metrics, dashboard statistics (plan: `docs/superpowers/plans/2026-11-20-phase-6b-analytics-goals.md`).

## Phase 7 — Profile, settings, export, backup

- **Objective:** user control over preferences and data.
- **Tasks:** profile and preferences; units; body measurements entry; JSON backup and restore; CSV export; restore validation; reset data with confirmation.
- **Acceptance:** backup then restore on an empty install reproduces identical data; a corrupt or wrong-version file is rejected with a clear message and no data change.
- **Tests:** backup round-trip, invalid-file rejection, unit preference tests.
- **Plan:** `docs/superpowers/plans/2026-11-20-phase-7-profile-data.md`. Body measurements entry was built in 6b.

## Phase 8 — Testing, optimisation, bug fixing

- **Objective:** hardening.
- **Tasks:** end-to-end workflow tests; performance check with several years of generated data; accessibility pass (contrast, touch targets, screen-reader labels); bug fixing; documentation review.
- **Acceptance:** all tests pass; lists and charts stay responsive on the large dataset; no known data-loss bugs.
- **Status:** complete. Workflows in `src/features/workflows.test.tsx`, performance in `src/features/performance.test.ts` (data from `src/db/testing/generateHistory.ts`), accessibility audit in `src/features/accessibility.test.tsx`. Findings and fixes are listed in FEATURE_STATUS.md.

## Phase 9 — Personal deployment and release preparation

- **Objective:** a standalone build on the owner's Android phone.
- **Tasks:** app icon, splash and identifiers; Android APK build; install and smoke test; written checklist for public release (privacy policy, store requirements, iOS verification, optional sync).
- **Acceptance:** the installed app runs without the development server and keeps data across updates.
- **Licence tasks before any public release:** publish the resized drawings (`assets/exercises/workout-guide/`) somewhere public under CC BY-SA 4.0 and link it from the library credit line; app-store DRM (notably iOS) is only acceptable under CC BY-SA if that DRM-free copy exists.
- **Limitations:** iOS build and store submission are documented, not performed.
- **Decisions (owner, 2026-11-20):** local Gradle build on the PC (not EAS); keep the package `com.fittrack.app` (superseded 2026-12-05: the app was renamed to Galaw, package `io.github.jessyforg.galaw`); add `expo-splash-screen` and `expo-system-ui`.
- **Status:** complete (2026-11-21). versionCode 1 was installed on the owner's phone (Xiaomi, Android 15) and the smoke test passed; versionCodes 3 and 4 were installed over it as updates and the owner confirmed all data was kept. Steps and checklist: `docs/RELEASE.md`.

## Phase 10 — Features chosen from Hevy, and the "Iron & plates" redesign

Owner request 2026-11-23: research Hevy (free and Pro), choose features, build them all, and make the app more polished. Owner decisions: "Iron & plates" look with Barlow Semi Condensed; light theme; progress photos backed up separately from the data backup; one branch (`feature/phase-10`) with a commit per phase, no merge or version bump until the owner reviews. Built in the order 10c, 10a, 10b, 10d, 10e, because every later phase adds UI that should be built on the theme once.

- **10c — Theme and redesign.** Light and dark palettes, Appearance setting, theme hooks, shared `Stat`, `SectionHeader`, `Sheet`, pill buttons, week strip on Home, plate-coloured activity tones, new icons. Design record: [DESIGN.md](DESIGN.md). Acceptance: every screen draws from the active palette (enforced by `consistency.test.ts`), both palettes pass the contrast tests.
- **10a — Gym tools and analytics (no new dependencies).** Plate calculator and warm-up sets (sheet on each lifting exercise; bar and owned plates and warm-up preset saved in `app_settings`), sets per muscle group (Insights), monthly report (`/report/YYYY-MM`). Acceptance: calculations unit-tested in `src/domain/plates.ts` and `warmup.ts`; report figures match fixtures.
- **10b — Supersets.** Migration 010 (`superset_next` on workout exercises and routine items). Join an exercise to the next from the workout or the routine editor; a superset shares a coloured edge and a "Superset A" label; rest starts only after the last exercise of the superset. Acceptance: grouping and rest rules unit-tested (`src/domain/supersets.ts`); routines carry supersets into workouts; removing the last exercise ends its superset.
- **10d — Rest alert and progress photos.** `expo-notifications` and `expo-image-picker` (owner approved). Profile → Alert when rest ends schedules one local notification for the end of each rest (cancelled by Skip, a new set or finishing). Body → Progress photos: take or choose, kept in the app's private folder, compare two side by side. Migration 011. Data → Back up photos / Restore photos, a separate file; restoring adds missing photos and removes none.
- **10e — Muscle heatmap.** Front and back figures drawn for Galaw from simple SVG shapes (no outside artwork), each muscle shaded in four steps by its share of the most-trained muscle's sets (`src/domain/heatmap.ts`). Shown with the sets-per-muscle bars in Insights and in the monthly report.
- **Status:** 10a–10e built (2026-11-23) and on `main`; the Galaw rename (versionCode 7, 2026-12-05) and the tab-label fix (versionCode 8) followed. Awaiting the owner's check on the phone: the "device check pending" items in FEATURE_STATUS.md.
