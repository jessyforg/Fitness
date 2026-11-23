# Product requirements

This is the working statement of what the MVP must do. Implementation status is tracked in [FEATURE_STATUS.md](FEATURE_STATUS.md).

## Navigation

Five bottom tabs:

| Tab      | Purpose                                |
| -------- | -------------------------------------- |
| Home     | Dashboard and fitness overview         |
| Plans    | Built-in programs and custom routines  |
| Track    | Activity selection and tracking        |
| Insights | Analytics, history and progress        |
| Profile  | Goals, preferences and data management |

An active session stays reachable from every screen through a persistent bar above the tab bar.

## Module A — Dashboard

- Today's planned activities and a quick-start entry to tracking.
- Weekly and monthly summaries: completed sessions and active duration.
- Streaks, goal progress, recent activity, personal highlights.
- Every figure is computed from stored records. New users see helpful empty states, never sample numbers.

## Module B — Activity tracking

Each category gets a tracking screen suited to it, on shared session infrastructure.

| Category                    | What is recorded                                                                                               |
| --------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Strength training           | Exercises, sets, reps, weight (kg or lb), rest, volume, records, per-exercise history                          |
| Bodyweight and calisthenics | Exercises, sets, reps, hold duration, added weight, assisted variations, history                               |
| Running and walking         | Distance, duration, pace, speed, steps (manual), notes                                                         |
| Cycling and cardio          | Duration, distance, speed, pace where relevant, resistance or intensity, manual heart rate, indoor or outdoor  |
| HIIT and circuits           | Exercises, rounds, work and rest intervals, duration, exercise completion                                      |
| Yoga, mobility, flexibility | Activity type, duration, poses or exercises, intensity, notes                                                  |
| Sports and other            | Activity type (swimming, hiking, dance, custom), duration, optional distance, intensity, notes, custom metrics |

Distance and duration can be entered by hand. GPS is out of scope.

## Module C — Exercise and activity library

- Browse by category; search; filter by muscle group and equipment.
- View description, instructions, primary and secondary muscles.
- Create custom exercises and custom activity types.
- Ships with a curated catalogue stored locally. No paid APIs.
- Exercise drawings (three movement frames) ship for 289 of 295 built-in exercises, with in-app credits (added in Phase 3.5 at the owner's request).

## Module D — Programs and routines

**Built-in programs**, organised by level, objective, category, weekly frequency and equipment. Planned set: Beginner Full Body, Upper/Lower, Push/Pull/Legs, Strength Development, Hypertrophy, Beginner Running, 5K Preparation, Bodyweight Training, Mobility and Flexibility, General Fitness.

- Each has a description, target audience, difficulty, schedule and activities with exercise detail.
- Adopting a program creates an editable copy; the built-in original is never changed.
- Programs follow conservative, widely used training conventions. No medical or unsafe prescriptions.

**Custom routines:** create, edit, delete, duplicate; add, remove and reorder activities; set targets, rest intervals, and duration or distance targets; schedule them; reuse as templates.

## Module E — Progress and analytics

| Area        | Content                                                                         |
| ----------- | ------------------------------------------------------------------------------- |
| Activity    | Totals, frequency, duration, weekly distribution, monthly trend, category split |
| Strength    | Weight progression, volume, records, exercise history, period comparisons       |
| Cardio      | Distance, pace, speed, duration, frequency over time                            |
| Consistency | Streaks, weekly and monthly goals, training calendar, completion rate           |
| Body        | Weight history, measurements, historical comparison                             |

- Weekly, monthly and historical views; per-exercise charts; category and date-range filters.
- Missing data is shown as missing, never filled in.
- No single cross-activity "performance score". Incompatible measurements are never combined.

## Module F — Goals and profile

- Profile: name, fitness level, objectives, preferred categories, units, height, weight, measurements, available equipment, weekly targets.
- Measurable goals, for example: four activities a week, run 5 km, beat a lifting record, 150 active minutes a week, keep a streak.
- Goals can be reviewed, edited and archived.

## Module G — History

- Full session history with list and calendar browsing.
- Search, category filter, date filter, session detail.
- Completed sessions can be edited where sensible. Edits recompute records and never alter other sessions.

## Module H — Data management

- Local SQLite storage with migrations.
- Export, backup and restore. Restored files are validated before anything is written.
- The user owns their data. The design leaves room for optional cloud sync later.

## Reliability

- Works with no internet connection.
- Active sessions save progress as each entry is made.
- If the app is killed mid-session, the session is offered for resume, finish or discard on next launch.
- No workout record is lost silently.

## UI and UX

- Dark-first, minimal, consistent across every category.
- Large touch targets, fast number entry, readable charts, clear completion states.
- Accessible contrast, keyboard-aware layouts, loading, empty and error states.
- Destructive actions ask for confirmation.
- One shared design system: tokens and reusable components.

## Phase 10 additions (owner approved 2026-11-23)

Chosen from a review of Hevy's free and Pro features: plate calculator, warm-up set calculator, supersets, sets per muscle group, muscle heatmap, monthly report, rest-timer alert when the phone is locked, progress photos (backed up separately), and a light theme. Hevy features that stay out of scope are those in the list below (social feed, accounts and sync, wearables, AI coaching, the coach platform, subscriptions).

## Out of scope for the MVP

AI workout generation, coaching or recommendations; nutrition and calorie tracking; social features and messaging; online accounts; cloud sync; subscriptions; paid APIs; GPS route recording; advanced wearable integration; trainer or gym management; leaderboards.

Nothing is added to the MVP without the owner's approval.

## Definitions proposed by the developer

These were not specified by the owner and are open to change.

| Term                  | Proposed definition                                                                       |
| --------------------- | ----------------------------------------------------------------------------------------- |
| Day streak            | Consecutive calendar days with at least one completed session                             |
| Week streak           | Consecutive weeks in which the weekly session target was met                              |
| Training volume       | Sum of reps × weight over completed, non-warm-up sets                                     |
| Estimated one-rep max | Epley formula, shown only for sets of 1–10 reps and always labelled as an estimate        |
| Completion rate       | Scheduled activities completed ÷ scheduled activities, for past dates only                |
| Active duration       | The session's recorded duration; for timed sessions, end minus start, editable afterwards |
