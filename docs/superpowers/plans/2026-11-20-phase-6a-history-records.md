# Phase 6a — History, Session Editing and Personal Records Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** See every finished session (list, calendar, search, category filter), open and edit one, delete it from history, and get personal records that are always derived from stored sets and recomputed whenever history changes.

**Architecture:** Records are calculated by a pure domain function over a chronological list of performances and written to `personal_records` as a timeline (one row each time a best improved). A repository rebuilds the records for exactly the exercises and activity types a change touched, inside the same transaction as the change. History reads go through a new `historyRepository`. Phase 6b adds charts, goals and the dashboard on top.

**Spec:** docs/PRODUCT_REQUIREMENTS.md Modules E (records), G (history); docs/DEVELOPMENT_ROADMAP.md Phase 6; docs/DATABASE_SCHEMA.md (`personal_records`, integrity rules: analytics read only completed sessions and completed sets); CLAUDE.md.

## Decisions

| Decision                                                                                                                                                                                                                                                                                                          | Why                                                                                                                            |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Record kinds per exercise: `max_weight`, `est_1rm` (Epley, 1–10 reps only, labelled "estimated"), `max_set_volume` — external load only; `max_reps` for bodyweight sets; `max_hold` for holds. Per cardio activity type: `longest_distance`, `longest_duration`, `best_pace` (only for sessions of at least 1 km) | Load modes decided in 4a: assistance and added weight are not ordinary load; short sprints would make pace records meaningless |
| Counted sets: completed, `normal` (not warm-up), not interval round ticks                                                                                                                                                                                                                                         | Same rules as volume                                                                                                           |
| A record row is written only when it beats the previous best (strictly); ties keep the earlier date                                                                                                                                                                                                               | Honest timeline                                                                                                                |
| Rebuild per affected exercise/activity inside the write's transaction: finishing, editing a completed session, deleting it                                                                                                                                                                                        | Records can never disagree with history                                                                                        |
| Completed sessions are editable (sets, notes, duration, cardio fields, results); discarded ones are not. "Delete" on a completed session marks it discarded                                                                                                                                                       | PRD: "editable records where appropriate"; nothing is hard-deleted                                                             |
| Insights tab opens on History (list with search and category chips; month calendar view). 6b adds analytics sections above it                                                                                                                                                                                     | One place for the past                                                                                                         |

## Review Focus

1. Editing a finished session's weight down removes a record it had set, and the previous best becomes current again.
2. Deleting a session with a record removes the record and restores the earlier best.
3. Assisted, weighted-bodyweight, warm-up, incomplete and round-tick sets never create weight records.
4. A tie does not create a new record; equal values on the same day are handled.
5. Calendar months across year boundaries and with no sessions show honest empty states.

---

### Task 1: Record calculation (domain)

`src/domain/records.ts`: `recordsFromHistory(performances)` → record events. Inputs are typed per kind (set performances with load mode, reps, weight, hold; cardio performances with distance and duration). `estimatedOneRepMax(weightG, reps)` (Epley; null outside 1–10 reps). Table tests: progression, ties, exclusions, est 1RM range, pace minimum distance, empty input.

### Task 2: Records repository and hooks

`recordRepository.ts`: `rebuildRecords(tx, { exerciseIds, activityTypeIds })`, `recordsForSession(db, sessionId)`, `currentRecords(db, exerciseId)`, `cardioRecords(db, activityTypeId)`. `finishSession` rebuilds for the session; session edits on completed sessions rebuild; `deleteSessionFromHistory` (completed → discarded) rebuilds. Allow detail-repository writes on completed sessions (not discarded). Tests including Review Focus 1–4.

### Task 3: History repository

`listHistory(db, { query?, categoryId?, limit, before? })` newest first with per-session summary (duration, completed sets, volume, distance, records count); `historyMonth(db, year, month)` → days with session titles; `exerciseHistory(db, exerciseId, limit)` (date, best set). Tests including month boundaries and search on title/notes.

### Task 4: Insights → History UI

List (search, category chips, load more), calendar month view (prev/next, day dots, day list), session row → session screen. Summary shows "New records" and an Edit / Delete bar for completed sessions; edit mode reuses the trackers. Exercise detail page gains "Your records" and recent history. Tests.

### Task 5: Docs, verification, review.
