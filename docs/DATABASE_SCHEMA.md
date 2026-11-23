# Database schema

Status: implemented as migrations `001` to `008` in `src/db/migrations/` (`001_initial` is the schema; `002`, `003` and `006` seed the catalogue, drawings and programs; the rest are listed below). The SQL there is authoritative; this document explains it.

## Changes made during implementation

| Change                                                                                                                                                                                                                                                                                                                | Why                                                                                                      |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Seed ids are readable stable slugs (`builtin:exercise:barbell-bench-press`); user rows use UUID v4                                                                                                                                                                                                                    | Easier to maintain than fixed UUIDs, and the prefix can never collide with a UUID                        |
| `exercises.category_id` (NOT NULL, references `activity_categories`)                                                                                                                                                                                                                                                  | The library browses exercises by category                                                                |
| `exercises.instructions` stores newline-separated steps                                                                                                                                                                                                                                                               | Simple numbered display without JSON                                                                     |
| Muscles are validated against a fixed list in `src/domain/catalog.ts`, not a SQL CHECK                                                                                                                                                                                                                                | One list shared by validation, filters and labels                                                        |
| Extra CHECKs: `ended_at >= started_at`; personal records reference exactly one of exercise or activity type; scheduled activities need a routine or activity type; `user_profile.id = 1`; heart rate 20-250                                                                                                           | They encode rules already stated below                                                                   |
| Migration 008: index `sessions_status_started` on `sessions(status, started_at, id)`                                                                                                                                                                                                                                  | History pages and exercise history read sessions newest first from the index instead of sorting them all |
| Migration 007: `cardio_details.target_duration_s`, `target_distance_m` hold a cardio routine's targets for the session; built-in content revised (5K Preparation easy runs 15/20 min and "Distance run" names, Strength Development labelled beginner, safer row wording). Stopping a program archives its routines   | Cardio targets visible while running; content reviewed as a coach would                                  |
| Migration 006: `session_exercises.target_sets`, `target_reps_min`, `target_reps_max`, `target_hold_s`, `target_duration_s`, `target_distance_m` snapshot a routine's targets when a session starts from it; the ten built-in programs are seeded with stable ids (`builtin:program:<slug>`, `builtin:routine:<slug>`) | Sessions keep the targets they started with; routines can change freely                                  |
| Program days: `day_no` counts from the program start (day 1 = start date). A program that defines only week 1 repeats it for `duration_weeks`. Adopting copies the program, routines, items and days (`source_program_id`) and creates `scheduled_activities` for every date; one program is active at a time         | Predictable dates; built-ins never change                                                                |
| Finishing a session started from a scheduled activity sets that row to `completed` with `session_id`; discarding leaves it `planned`                                                                                                                                                                                  | Completion rate stays honest                                                                             |
| Migration 005: `interval_details.timer_started_at`, `paused_at`, `paused_ms`, `skipped_ms`; the timer is derived from them (`src/domain/intervals.ts`). `rounds_completed` is written when the session finishes                                                                                                       | A paused or skipped timer is correct after a restart; finishing early is recorded honestly               |
| Migration 005 seeds built-in `metric_definitions` (laps, goals, points, sets won, games won, elevation gain, rounds). `session_metrics.value` 0 is a real value; no row means not recorded                                                                                                                            | Sports results without free-form data                                                                    |
| `exercises.load_mode` (migration 004): `external`, `bodyweight`, `weighted`, `assisted`; sets copy it into `session_sets.load_mode`                                                                                                                                                                                   | Only `external` weight is ordinary load; assistance and added weight must not count as records or volume |
| While a session is in progress, `sessions.duration_s` holds an optional manual duration; on finish it is kept, otherwise the elapsed time is stored                                                                                                                                                                   | Supports logging a workout afterwards without a schema change                                            |
| `exercises.media_uri` holds `workout-guide:<slug>`; the app maps it to bundled images. Unknown values mean "no drawing"                                                                                                                                                                                               | Images ship with the app; the database stores only a reference                                           |
| `local_date` columns have a shape CHECK only (`YYYY-MM-DD`); calendar validity is checked in `src/domain/dates.ts`                                                                                                                                                                                                    | SQLite has no date validator                                                                             |

## Conventions

| Topic            | Rule                                                                                      |
| ---------------- | ----------------------------------------------------------------------------------------- |
| Primary keys     | `id TEXT`, UUID v4. Seeded rows use fixed UUIDs so seeding is repeatable                  |
| Instants         | `INTEGER`, UTC epoch milliseconds                                                         |
| Calendar dates   | `local_date TEXT`, `YYYY-MM-DD`, captured in the device timezone at the time of the event |
| Weight           | `INTEGER` grams                                                                           |
| Distance, length | `INTEGER` metres (body measurements in millimetres)                                       |
| Duration         | `INTEGER` seconds                                                                         |
| Booleans         | `INTEGER` with `CHECK (x IN (0,1))`                                                       |
| Enumerations     | `TEXT` with a `CHECK` list                                                                |
| Numeric sanity   | `CHECK` constraints for non-negative values and valid ranges                              |
| Audit columns    | `created_at` and `updated_at` on mutable tables                                           |
| Deletion         | Rows referenced by history are archived (`archived_at`), not deleted                      |
| Settings         | `PRAGMA foreign_keys = ON`, `journal_mode = WAL`                                          |
| Versioning       | `PRAGMA user_version`, numbered forward-only migrations                                   |

Derived values (pace, speed, volume, estimated one-rep max) are calculated, not stored.

## Catalogue

**activity_categories** — the seven top-level categories.

| Column                             | Notes                                                   |
| ---------------------------------- | ------------------------------------------------------- |
| id, key (unique), name, sort_order |                                                         |
| tracking_mode                      | `strength`, `cardio`, `interval`, `mobility`, `general` |
| is_builtin                         |                                                         |

**activity_types** — what a session is: Running, Weight Training, Yoga, Swimming, custom types.

| Column                                      | Notes                             |
| ------------------------------------------- | --------------------------------- |
| id, category_id → activity_categories, name |                                   |
| supports_distance                           | Whether distance fields are shown |
| is_builtin, archived_at                     |                                   |

**exercises** — movements and poses used inside sessions.

| Column                                          | Notes                                                                                          |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| id, name, description, instructions             |                                                                                                |
| equipment                                       | `none`, `barbell`, `dumbbell`, `kettlebell`, `machine`, `cable`, `band`, `bodyweight`, `other` |
| measure                                         | `reps_weight`, `reps`, `hold`, `duration`                                                      |
| media_uri                                       | Nullable; reserved for future illustrations                                                    |
| is_builtin, archived_at, created_at, updated_at |                                                                                                |

**exercise_muscles** — `(exercise_id, muscle, role)` with role `primary` or `secondary`. Primary key on all three.

## Sessions

**sessions** — shared by every activity.

| Column                                       | Notes                                    |
| -------------------------------------------- | ---------------------------------------- |
| id, activity_type_id → activity_types        |                                          |
| status                                       | `in_progress`, `completed`, `discarded`  |
| title                                        | Snapshot of the routine or activity name |
| started_at, ended_at, local_date             |                                          |
| duration_s                                   | Active duration; editable after the fact |
| intensity                                    | Nullable, 1–10                           |
| notes                                        |                                          |
| routine_id → routines                        | Nullable, `ON DELETE SET NULL`           |
| scheduled_activity_id → scheduled_activities | Nullable                                 |
| created_at, updated_at                       |                                          |

Unique partial index on `status` where `status = 'in_progress'`: at most one active session.

**session_exercises**

| Column                                                                  | Notes                                                                                               |
| ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| id, session_id → sessions (cascade), exercise_id → exercises (restrict) |                                                                                                     |
| position                                                                | Order in the session                                                                                |
| exercise_name                                                           | Snapshot, so history survives renames                                                               |
| target_rest_s, notes                                                    |                                                                                                     |
| superset_next                                                           | 0/1 (migration 010): joined to the next exercise in a superset; rest follows only the last of a run |

**session_sets**

| Column                                                          | Notes                                                     |
| --------------------------------------------------------------- | --------------------------------------------------------- |
| id, session_exercise_id → session_exercises (cascade), position |                                                           |
| round_no                                                        | Nullable; used by interval sessions                       |
| set_kind                                                        | `normal`, `warmup`                                        |
| load_mode                                                       | `external`, `bodyweight`, `weighted`, `assisted`          |
| reps, weight_g, hold_s, rest_s                                  | Nullable; which apply depends on the exercise's `measure` |
| completed_at                                                    | Null until the set is ticked off                          |

**cardio_details** — one row per session, keyed by `session_id`.

| Column                                                                        | Notes                         |
| ----------------------------------------------------------------------------- | ----------------------------- |
| distance_m, steps, avg_hr_bpm, max_hr_bpm, elevation_gain_m, resistance_level | All nullable                  |
| environment                                                                   | `indoor`, `outdoor`, nullable |

**interval_details** — one row per session: `rounds_planned`, `rounds_completed`, `work_s`, `rest_s`.

**metric_definitions** and **session_metrics** — typed custom metrics for sports and other activities. A definition has a key, name, unit and value kind; `session_metrics` holds `(session_id, metric_id, value)`.

Mobility sessions need no detail table: they use the shared session plus `session_exercises` and `session_sets` with `hold_s`.

## Planning

**programs**

| Column                                                | Notes                                                     |
| ----------------------------------------------------- | --------------------------------------------------------- |
| id, name, description, target_audience                |                                                           |
| level                                                 | `beginner`, `intermediate`, `advanced`                    |
| objective, category_id, days_per_week, duration_weeks |                                                           |
| equipment                                             | `none`, `minimal`, `gym`                                  |
| is_builtin                                            | Built-in rows are read-only                               |
| source_program_id → programs                          | Set on the user's copy when a built-in program is adopted |
| is_active, adopted_at, archived_at                    |                                                           |

**program_days** — `id, program_id (cascade), week_no, day_no, routine_id, label`.

**routines**

| Column                                          | Notes                                                        |
| ----------------------------------------------- | ------------------------------------------------------------ |
| id, name, description, activity_type_id         |                                                              |
| program_id → programs                           | Nullable, cascade; set when the routine belongs to a program |
| rounds, work_s, interval_rest_s                 | Nullable; interval routines only                             |
| is_builtin, archived_at, created_at, updated_at |                                                              |

**routine_items**

| Column                                                                        | Notes                                                                |
| ----------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| id, routine_id (cascade), position                                            |                                                                      |
| exercise_id                                                                   | Nullable; null for a pure distance or duration target                |
| target_sets, target_reps_min, target_reps_max, target_weight_g, target_hold_s | Nullable                                                             |
| target_duration_s, target_distance_m, rest_s, notes                           | Nullable                                                             |
| superset_next                                                                 | 0/1 (migration 010), copied into the session when the routine starts |

**scheduled_activities**

| Column                                       | Notes                                                     |
| -------------------------------------------- | --------------------------------------------------------- |
| id, local_date                               |                                                           |
| routine_id, activity_type_id, program_day_id | Nullable; at least one of routine or activity type is set |
| status                                       | `planned`, `completed`, `skipped`                         |
| session_id → sessions                        | Set when completed                                        |

## Progress

**personal_records** — a cache derived from completed sessions. It can be rebuilt at any time and is recomputed, in the same transaction, when a session is finished, edited or deleted from history. Each row is one occasion a record was strictly beaten (a tie keeps the earlier date), which gives a record timeline. Pace is seconds per km and only counts sessions of at least 1 km.

| Column                                               | Notes                                                                                                                  |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| id, exercise_id or activity_type_id                  | Exactly one is set                                                                                                     |
| record_kind                                          | `max_weight`, `est_1rm`, `max_reps`, `max_set_volume`, `max_hold`, `longest_distance`, `longest_duration`, `best_pace` |
| value                                                | Integer in the canonical unit for that kind                                                                            |
| session_id (cascade), set_id (nullable), achieved_at |                                                                                                                        |

**goals**

| Column                                     | Notes                                                                                                                                  |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| id                                         |                                                                                                                                        |
| kind                                       | `weekly_sessions`, `weekly_minutes`, `monthly_sessions`, `single_distance`, `exercise_record`, `body_weight`, `week_streak`            |
| target_value                               | Integer in the canonical unit for that kind                                                                                            |
| category_id, activity_type_id, exercise_id | Nullable scope                                                                                                                         |
| start_date, due_date                       |                                                                                                                                        |
| status                                     | `active`, `achieved`, `archived`. The app writes `active` and `archived`; progress, including "achieved", is computed and never stored |
| achieved_at, created_at, updated_at        |                                                                                                                                        |

**body_measurements** — `id, metric, value, measured_at, local_date, note`. No session references a measurement, so deleting one is a real delete. `metric` is one of `weight`, `body_fat`, `waist`, `chest`, `hips`, `arm`, `thigh`, `calf`, `neck`. Values are grams, millimetres, or hundredths of a percent for body fat.

**app_settings** (migration 009) — `key, value`, both text. Parsed by `src/domain/settings.ts`, which falls back to a default for any missing or unreadable value. Keys: `theme` (`system`, `light`, `dark`); `platesKg` and `platesLb` (`bar|plate,plate,…` in hundredths of the unit, e.g. `2000|2500,2000,1500`); `warmup` (`light`, `standard`, `thorough`); `restAlert` (`true`/`false`, off by default). Included in backups like every table; reset clears it.

**progress_photos** (migration 011) — `id, local_date, taken_at, file_name, width, height, note, created_at`. The image is `file_name` in the app's private `progress-photos/` folder. Nothing references a photo, so deleting is a real delete (row and file). The data backup carries these rows but not the images; the separate photo backup (`src/domain/photoBackup.ts`) carries the images. Reset deletes the folder.

**user_profile** — a single row: `display_name, fitness_level, weight_unit (kg|lb), distance_unit (km|mi), height_mm, week_starts_on, created_at, updated_at`.

**profile_preferences** — `(kind, value)` rows for preferred categories, objectives and available equipment.

## Indexes

| Index                                                                                | Purpose                            |
| ------------------------------------------------------------------------------------ | ---------------------------------- |
| sessions `(status, local_date)`                                                      | History, calendar, dashboard       |
| sessions `(activity_type_id, local_date)`                                            | Category filters and cardio trends |
| session_exercises `(session_id, position)`                                           | Loading a session                  |
| session_exercises `(exercise_id)`                                                    | Per-exercise history               |
| session_sets `(session_exercise_id, position)`                                       | Loading sets                       |
| personal_records `(exercise_id, record_kind, achieved_at)`                           | Current records and timeline       |
| scheduled_activities `(local_date)`                                                  | Today's plan, completion rate      |
| body_measurements `(metric, local_date)`                                             | Body charts                        |
| routine_items `(routine_id, position)`, program_days `(program_id, week_no, day_no)` | Plan loading                       |

## Integrity rules

- Completed sessions hold snapshots of names and copies of targets, so editing a routine, program or exercise never changes history.
- An exercise or activity type that any session references cannot be deleted, only archived.
- Discarding a session marks it `discarded`; it is excluded from all analytics.
- Analytics read only `completed` sessions and only sets with `completed_at` set.
- Built-in catalogue and program rows are never modified by the user; changes happen on copies.

## Seed data

The built-in catalogue (categories, activity types, exercises, programs) is inserted by seed migrations using fixed ids and `INSERT OR IGNORE`, so re-running is safe and later seed additions do not disturb user data.
