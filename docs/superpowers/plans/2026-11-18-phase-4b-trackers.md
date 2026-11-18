# Phase 4b — HIIT, Mobility, Sports and Custom Activities Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Dedicated trackers for interval training (HIIT, circuits) and mobility (yoga, stretching, pilates), custom metrics for sports and other activities, and custom activity types created from Track, on the Phase 4a session infrastructure.

**Architecture:** New entries in `src/features/sessions/trackers.tsx` (interval → `IntervalTracker`, mobility → `MobilityTracker`, general → `SimpleTracker` + `MetricsCard`). The interval timer is a pure function of stored timestamps, so it survives restarts and pauses. Mobility reuses the 4a exercise list (holds), extracted into a shared `ExerciseList` without changing behaviour.

**Spec:** docs/PRODUCT_REQUIREMENTS.md Module B (E, F, G), docs/DEVELOPMENT_ROADMAP.md Phase 4b, docs/DATABASE_SCHEMA.md (`interval_details`, `metric_definitions`, `session_metrics`), CLAUDE.md.

## Decisions

| Decision                                                                                                                                                    | Why                                                                 |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Migration 005: `interval_details.timer_started_at`, `paused_at`, `paused_ms`, `skipped_ms`; seed built-in metric definitions                                | A paused or skipped timer must stay correct after a restart         |
| `intervalClock(config, timer, now)` in `src/domain/intervals.ts` returns round, phase (`ready`, `work`, `rest`, `done`), seconds left, and rounds completed | Pure and table-tested; no in-memory ticking state                   |
| No rest after the last round                                                                                                                                | Common HIIT convention; total = rounds × work + (rounds − 1) × rest |
| `finishSession` stores `rounds_completed` from the clock when interval details exist                                                                        | "Finishing early" is recorded honestly                              |
| HIIT exercises reuse `session_exercises`; ticking an exercise in a round creates a completed set with `round_no`                                            | No new tables                                                       |
| Mobility = exercise list with holds, duration, intensity, notes; picker opens on the Mobility category; no rest timer                                       | Holds already work in 4a                                            |
| Built-in metrics: laps, goals, points, sets won, games won, elevation gain (m), rounds                                                                      | Common numbers for sports; custom metrics later if needed           |
| Custom activity type: name (unique, case/space-insensitive), category, distance yes/no                                                                      | Deferred from the Phase 3 review                                    |

## Review Focus

1. Interval timer after a restart, a pause, or a skip → correct round, phase and seconds left.
2. Finishing an interval session early → `rounds_completed` equals rounds actually completed.
3. Custom activity type with a duplicate or blank name → field error, nothing saved.
4. A metric value of 0 is stored (it is a real result); clearing removes the metric.
5. The large interval countdown at the largest font size → no clipping.

---

### Task 1: Migration 005 and the interval clock

- Migration as decided; metric definitions seeded with ids `builtin:metric:<key>`.
- `intervalClock` with tests: before start (`ready`); mid-work; mid-rest; last round has no rest; `done` after total; pause freezes time; resume continues; skip advances to the next phase; rounds completed counts finished work phases.

### Task 2: Interval and metric repositories

- `configureIntervals(db, sessionId, { rounds, workS, restS })` (only before the timer starts), `startIntervalTimer`, `pauseIntervalTimer`, `resumeIntervalTimer`, `skipIntervalPhase(now)`, `toggleRoundExercise(db, sessionExerciseId, roundNo, now)`.
- `listMetricDefinitions`, `setSessionMetric(db, sessionId, metricId, value | null)`.
- `getSessionDetail` adds `intervals` and `metrics`. `finishSession` stores `rounds_completed`.
- `createCustomActivityType` returns field errors (blank, duplicate, unknown category).
- Tests for each, including restart (reopen a file database mid-pause).

### Task 3: IntervalTracker

Setup (rounds, work, rest; "Start timer"), then a large countdown with phase, round "3 of 8", pause/resume, skip, and the circuit's exercises with a per-round done toggle. Summary shows rounds completed. Tests including restart mid-pause.

### Task 4: MobilityTracker and shared ExerciseList

Extract the 4a exercise cards into `ExerciseList` (props: `restTimer`, `pickerCategory`). Mobility: exercise list (holds), duration, intensity, notes. The 4a strength tests must pass unchanged.

### Task 5: Metrics and custom activity types

`MetricsCard` for general activities (add a metric from the list, value field, remove). Track: "Add an activity" → form (name, category, distance) → starts immediately. Tests.

### Task 6: Docs, verification, review.
