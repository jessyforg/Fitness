# Phase 5 — Programs and Routines Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Build your own routines, schedule them, adopt a built-in program as an editable copy, see today's plan on Home, and start a session from a routine with its targets — without ever changing past sessions.

**Architecture:** A `plans` feature with two repositories (`routineRepository`, `programRepository`) over the existing tables (`routines`, `routine_items`, `programs`, `program_days`, `scheduled_activities`). Starting from a routine copies its items into the session (names and targets snapshotted), so editing a routine later never alters history. Built-in programs are seed data (migration 006); adopting copies program, routines, items and days, then schedules dates.

**Spec:** docs/PRODUCT_REQUIREMENTS.md Module D, docs/DEVELOPMENT_ROADMAP.md Phase 5, docs/DATABASE_SCHEMA.md (planning tables, integrity rules), CLAUDE.md.

## Decisions

| Decision                                                                                                                                                                                                                                                                                              | Why                                              |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| Migration 006 adds target snapshot columns to `session_exercises` (`target_sets`, `target_reps_min`, `target_reps_max`, `target_hold_s`, `target_duration_s`, `target_distance_m`)                                                                                                                    | Sessions keep the targets they were started with |
| Starting from a routine pre-creates `target_sets` sets per exercise, with the target weight filled in when set; cardio routines copy duration/distance targets                                                                                                                                        | Fewer taps; targets visible while logging        |
| A program's days describe weeks; when a program has only week 1, it repeats for `duration_weeks`. `day_no` counts from the program start date (day 1 = start)                                                                                                                                         | Simple templates, predictable dates              |
| One active program at a time; adopting another asks first and stops the current one (future planned days removed, past kept)                                                                                                                                                                          | Clear "what's next"                              |
| Routines used by any session are archived, not deleted; unused ones are deleted                                                                                                                                                                                                                       | CLAUDE.md data rule                              |
| Finishing a session started from a scheduled activity marks it completed; discarding leaves it planned                                                                                                                                                                                                | Completion rate (Phase 6) stays honest           |
| Built-in programs: Beginner Full Body, Upper/Lower, Push/Pull/Legs, Strength Development, Hypertrophy, Beginner Running, 5K Preparation, Bodyweight Training, Mobility and Flexibility, General Fitness. Conservative volumes, rest days between hard days, "start light" guidance, no medical claims | PRD list and safety requirement                  |

## Review Focus

1. Editing or deleting a routine after sessions used it → past sessions unchanged.
2. Adopting a program twice or while another is active → no duplicate copies; clear choice.
3. A built-in program is never modified by edits to the adopted copy.
4. Reordering items quickly → positions stay contiguous and match the screen.
5. Scheduled dates near month ends and across timezone changes → correct local dates.

---

### Task 1: Migration 006 and built-in program seed

`src/db/seed/programs.ts` (typed data, slug ids `builtin:program:<slug>`, `builtin:routine:<slug>`, item ids derived), `006_programs.ts`. Tests: every program has days within `days_per_week`, every item references a real exercise of a compatible measure, item targets valid, cardio routines have a duration or distance, ids unique, re-run idempotent.

### Task 2: Routine repository

`listRoutines`, `getRoutine`, `createRoutine`, `updateRoutine`, `duplicateRoutine`, `deleteRoutine` (archive when referenced), items: `addRoutineItem`, `updateRoutineItem`, `removeRoutineItem`, `moveRoutineItem(id, direction)`. Validation (name, reps min ≤ max, positive targets). Built-in routines refuse edits. Tests.

### Task 3: Programs, scheduling, starting from a routine

`listPrograms(filters)`, `getProgram`, `adoptProgram(id, startDate, now)` (copy + schedule, single active), `stopProgram`, `scheduleRoutine(routineId, localDate)`, `unschedule`, `listScheduled(fromDate, toDate)`, `startFromRoutine(routineId, { scheduledActivityId?, now })` (copies targets, pre-creates sets), finish → scheduled completed. Tests including history isolation and dates across month ends.

### Task 4: Plans tab

Segments "Programs" and "My routines". Programs: filter chips (level, focus, days per week, equipment), list, detail (description, audience, schedule, each day's contents), "Start this program" with start date (today / tomorrow / next Monday). Active program card with the next planned days. Tests.

### Task 5: Routine screens

List with Start, Duplicate, Delete; builder (name, activity, items with targets, move up/down, remove), routine detail with Start and Schedule (next 14 days). Tests.

### Task 6: Today on Home, targets in the tracker

Home "Today" card: planned activities with Start. Tracker shows "Target: 3 × 8–12" under each exercise. Tests.

### Task 7: Docs, verification, review.
