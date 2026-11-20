# Phase 6b — Analytics, Goals, Body Metrics and Dashboard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Turn stored history into honest progress views: activity, strength, cardio, consistency and body analytics with charts; measurable goals with progress; body measurements; a Home dashboard built from real data.

**Architecture:** All calculations (periods, streaks, completion rate, goal progress, series) are pure functions in `src/domain/analytics.ts` and `src/domain/goals.ts` over plain rows. Repositories fetch rows only. Charts use `react-native-gifted-charts` (approved 2026-11-20) through one wrapper (`ChartCard`) that also offers a list of the values, so nothing is colour- or chart-only. No migration: `goals` and `body_measurements` exist since 001.

**Spec:** docs/PRODUCT_REQUIREMENTS.md Modules A, E, F; Definitions table (day streak, week streak, completion rate, active duration); docs/DEVELOPMENT_ROADMAP.md Phase 6; CLAUDE.md (no fake statistics).

## Decisions

| Decision                                                                                                                                                                                                                                                                                            | Why                                                                            |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Dependencies: `react-native-gifted-charts` 1.4.81 (pinned, over two weeks old) and its required gradient peer `expo-linear-gradient` (Expo SDK module, in Expo Go). `react-native-svg` was already installed                                                                                        | Owner approved the chart library; it throws at load without a gradient package |
| Every chart is one series in the accent colour, one y-axis, no legend (the title names it). Two measures of different scale (distance and pace) are two charts                                                                                                                                      | dataviz rules: one axis, single series needs no legend                         |
| Each chart has "Show values" listing the plotted numbers, and an accessibility label summarising it                                                                                                                                                                                                 | Table view for screen readers and exact reading                                |
| Weeks start on `user_profile.week_starts_on` (default Monday)                                                                                                                                                                                                                                       | Already in the schema                                                          |
| A week with no sessions counts 0 sessions (real); a strength or cardio series only has points for sessions that logged the measure (missing is not zero)                                                                                                                                            | PRD: missing data shown as missing                                             |
| Day streak: consecutive days with a finished session ending today, or yesterday if nothing yet today. Week streak: consecutive weeks meeting the weekly target (the active "sessions per week" goal, else 1), counting the current week only once it is met                                         | PRD definitions                                                                |
| Completion rate: scheduled activities dated before today that are completed ÷ all scheduled activities dated before today (skipped and missed count as not completed). Today is excluded until it is over                                                                                           | PRD definition: completed ÷ scheduled, past dates only                         |
| Goals: kinds as in the schema. Progress is computed, never stored; `status` is `active` or `archived` (no automatic "achieved" write). Weekly/monthly goals measure the current period; one-off goals (distance, lifting, body weight, week streak) show achieved once reached since the start date | A read never writes; history edits keep goals honest automatically             |
| Body weight goal direction comes from the latest weight on or before the start date (else the first after): target below it means lose                                                                                                                                                              | Lose and gain goals both work                                                  |
| Body measurements: entry with metric, value, date; list with delete (not referenced by sessions, so a real delete is allowed); weight chart                                                                                                                                                         | Phase 6 body analytics needs data; Phase 7 keeps profile fields                |
| Insights opens on "Progress" (analytics) with "History" as the second view                                                                                                                                                                                                                          | One place for the past                                                         |

## Review Focus

1. Every figure on Insights and Home matches a hand-checked fixture (domain tests).
2. Streaks across month and year boundaries, a missing today, and week starts other than Monday.
3. Goal progress after a session is edited or deleted.
4. Empty states: new install, one session, no strength sessions, no body data.
5. Units: lb/mi users see converted values everywhere, including body measurements.

---

### Task 1: Domain analytics and goals

`analytics.ts`: `weekStart`, `periodRange(kind, today, weekStartsOn)`, `summarize(facts)`, `weeklyCounts(facts, weeks, today, weekStartsOn)`, `categorySplit`, `dayStreak`, `bestDayStreak`, `weekStreak`, `completionRate`. `goals.ts`: `goalProgress(goal, inputs)`. Table tests with fixtures.

### Task 2: Repositories

`insights/analyticsRepository.ts` (session facts in a range, exercise series, cardio series, logged exercises and cardio activities, scheduled completion), `goals/goalRepository.ts` (create, update, archive, list active), `body/bodyRepository.ts` (add, list, delete, latest). Tests.

### Task 3: Chart wrapper and Insights Progress

`components/ChartCard` (bar and line, values list). Insights Progress view: period summary with previous-period comparison, sessions per week, category split, strength (exercise picker → heaviest set per session), cardio (activity picker → distance, pace), consistency (streaks, completion rate), body weight. Tests.

### Task 4: Goals and body screens

Routes `/goals`, `/goals/edit`, `/body`; Profile links. Tests.

### Task 5: Home dashboard

This week summary, streak, goal progress, recent activity, recent records; welcome empty state only with no history. Tests.

### Task 6: Docs, verification, review, merge.
