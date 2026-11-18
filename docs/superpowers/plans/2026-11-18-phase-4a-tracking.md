# Phase 4a — Strength, Bodyweight and Cardio Tracking Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Start, log, resume, finish and discard real workouts: set-by-set strength and bodyweight tracking with previous performance and a rest timer, cardio tracking with distance, pace and speed, a simple timed tracker for every other activity, and an active-session bar that is always one tap away. Every entry is written to SQLite as it is made.

**Architecture:** Repositories in `src/features/sessions` own all session SQL (exercises, sets, cardio details, notes, duration). Pure maths lives in `src/domain/workout.ts`. Timers are derived from stored timestamps (`started_at`, a set's `completed_at`), never from in-memory counters, so they survive the app being killed. The session screen picks a tracker by the activity's tracking mode through a small registry; Phase 4b adds interval and mobility trackers there.

**Spec:** docs/PRODUCT_REQUIREMENTS.md (Module B, Reliability, Navigation), docs/DEVELOPMENT_ROADMAP.md (Phase 4a, including the recorded assisted-weight decision), docs/DATABASE_SCHEMA.md, CLAUDE.md. Owner request 2026-11-18: no illustrator name on exercise pages.

## Global Constraints

- Write every change to SQLite immediately; finishing only changes status. Never keep workout data only in React state.
- Weight in grams, distance in metres, durations in seconds. Convert at the edges with `src/domain/units.ts`.
- One active session (existing rule). Starting while one exists offers to resume it.
- Units come from `user_profile` (default kg and km until the owner sets them).
- No new dependencies. No notifications in this phase (the rest timer is on-screen only).

## Decisions

| Decision                                                                                                                                                        | Why                                                                                                      |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `exercises.load_mode` (migration 004): `external`, `bodyweight`, `weighted`, `assisted`. Sets copy it                                                           | Records and volume (Phase 6) must not treat assistance or added load as ordinary weight (review finding) |
| Weight field label follows load mode: "Weight", "Added weight", "Assistance"; none for `bodyweight`                                                             | The number means different things                                                                        |
| Volume counts completed `normal` sets with `external` load only                                                                                                 | Avoids rewarding assistance; bodyweight load is unknown                                                  |
| Rest timer starts from the last completed set's `completed_at`; default 90 s, adjustable per exercise (`target_rest_s`)                                         | Survives restarts with no extra state                                                                    |
| Cardio duration = elapsed time, or a manual override the user enters                                                                                            | Supports logging after the fact (requirement: manual distance and duration)                              |
| Interval, mobility and general modes get a simple tracker now (timer, intensity 1–10, notes)                                                                    | Every activity is recordable today; 4b replaces it for interval and mobility                             |
| Minimal units choice (kg/lb, km/mi) in Profile                                                                                                                  | Logging weight is unusable for lb users without it; the full profile stays in Phase 7                    |
| Exercise pages show "Illustration credits · CC BY-SA 4.0" without a name; later (owner request) About was replaced by one credit line at the end of the library | Owner request; the licence allows credit on a credits screen                                             |

## Review Focus

1. **App killed mid-workout** → reopening shows the active-session bar and Home card; resuming shows every set exactly as entered, and the rest timer reflects real elapsed time.
2. **Rapid edits** (typing in a weight field, ticking sets quickly) → no lost or reordered writes; the final stored value equals the last typed value.
3. **Finishing twice or tapping finish during a write** → one completed session.
4. **Unit switch mid-workout** (kg → lb) → stored grams unchanged; display converts.
5. **Removing an exercise or set** → only that row goes; positions stay contiguous.

---

### Task 1: Credit line without a name

Modify `src/features/catalog/ExerciseFrames.tsx` (text "Illustration credits · CC BY-SA 4.0", accessibility label "Illustration credits, CC BY-SA 4.0"). Test: the bench press page does not contain "Bryl Lim"; About still does. Commit.

### Task 2: Database hardening (deferred from the Phase 3 review)

- `createSerialDb`: each transaction gets its own handle that throws "Transaction already finished" after commit or rollback.
- `openExpoDb`: cache the opened Db in a module-level promise so remounts and retries reuse one connection.
- Tests: using a stale `tx` throws; `openExpoDb` called twice returns the same Db (via the adapter seam in `expoDriver`, tested with a fake opener).

### Task 3: Load modes, preferences, units in Profile

- Migration `004`: `ALTER TABLE exercises ADD COLUMN load_mode TEXT NOT NULL DEFAULT 'external' CHECK (...)`; set `assisted` for the three assisted exercises, `weighted` for weighted pull-up, chin-up and dip and for bodyweight-category `reps_weight` exercises, `bodyweight` for other bodyweight-category exercises.
- `createCustomExercise` derives `load_mode` the same way.
- `src/features/profile/preferencesRepository.ts`: `getPreferences(db): { weightUnit, distanceUnit }` (defaults kg, km), `setPreferences(db, partial, now)` (upserts the single `user_profile` row; notifies `['user_profile']`).
- Profile tab: "Units" card with two chip groups.
- Tests: migration counts per mode; custom exercise mode; preferences defaults, update, persistence; Profile chips change stored units.

### Task 4: Workout maths (`src/domain/workout.ts`)

`formatDuration(s)` ("45:07", "1:02:03"); `elapsedSeconds(fromMs, nowMs)` (never negative); `paceSecondsPerUnit(distanceM, durationS, unit)` and `speedPerHour(distanceM, durationS, unit)` (null when distance or duration is 0); `formatPace(s)` ("5:30 /km"); `strengthVolumeGrams(sets)` (completed, normal, external only); `restRemaining(completedAtMs, targetS, nowMs)`. Table-driven tests including zero and edge inputs.

### Task 5: Session detail repository

In `src/features/sessions/`: `getSessionDetail(db, id)` (session, exercises with sets, cardio details); `addSessionExercise(db, sessionId, exerciseId)` (snapshots name, copies load mode, position = count, adds one empty set); `removeSessionExercise` (re-numbers positions); `addSet` (copies the previous set's values, uncompleted); `updateSet(db, setId, patch)`; `setCompleted(db, setId, completedAtOrNull)`; `removeSet` (re-numbers); `setRestTarget`; `updateCardio(db, sessionId, patch)` (upsert); `updateSessionFields(db, id, { notes?, intensity?, durationOverrideS? })`; `previousPerformance(db, exerciseId, beforeSessionId)` (completed sets from the latest completed session that used it). Only in-progress sessions can be edited (throws otherwise). All writes notify `['sessions']`. Tests cover each, the in-progress guard, contiguous positions, and that 20 concurrent `updateSet` calls leave the last value.

`finishSession` change: uses `durationOverrideS` when set.

### Task 6: Starting and resuming

- Track tab: category cards → activity types (single-type categories start directly) → `startSession` → `/session/<id>`. If `ActiveSessionError`: dialog "You have a session in progress" with "Resume it".
- `ActiveSessionBar` above the tab bar (custom `tabBar` rendering the bar plus `BottomTabBar`): title and live elapsed time; tap → session screen. Hidden when none.
- Home: "Unfinished session" card with Resume, Finish and Discard when one exists.
- Jest: `openExpoDb` mock reuses `globalThis.__fittrackTestDb` when a test sets it, to simulate restarts.
- Tests: start from Track lands on the session screen; second start offers resume; bar visible on all tabs while active; restart (re-render with the same DB) shows the bar and Home card.

### Task 7: Strength and bodyweight tracker

`/session/[id]` (stack screen with header actions Finish and Discard) renders by tracking mode. Strength tracker: exercise cards with previous performance ("Last time: 60 kg × 8, 60 kg × 8"), set rows (number, weight field per load mode, reps or hold seconds or duration seconds per measure, done toggle 48 dp), add set, remove set (long press → confirm), remove exercise (menu → confirm), add exercise (`/session/[id]/add-exercise` picker reusing library search; strength and bodyweight categories first), rest timer banner after a completed set (remaining time, +30 s, skip), session notes. Tests: add exercise, log two sets, values persist after re-render, previous performance shown in a second session, assisted exercise shows "Assistance", rest banner appears after completing a set.

### Task 8: Cardio tracker, simple tracker, finish and summary

- Cardio tracker: live elapsed time, distance, optional duration override, steps (walking/running), average heart rate, environment (indoor/outdoor), resistance level (cycling and machines); live pace and speed.
- Simple tracker (interval, mobility, general): elapsed time, duration override, intensity 1–10, notes.
- Finish: confirm dialog → `finishSession` → the same route shows a read-only summary (duration, exercises and completed sets, volume or distance, pace, speed). Discard: destructive confirm → back to Track.
- Tests: cardio entry and pace display; manual duration override used on finish; finish twice → one completed session; discard returns to Track and clears the bar; summary values.

### Task 9: Docs and verification

Docs (FEATURE_STATUS, ROADMAP, TESTING_STRATEGY device checklist incl. force-close mid-workout, DATABASE_SCHEMA migration 004, ARCHITECTURE tracker registry), typecheck, lint, tests, format check, Android export, expo-doctor, final review.
