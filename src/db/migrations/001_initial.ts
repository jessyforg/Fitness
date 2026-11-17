import type { Migration } from '../driver';

// Conventions (docs/DATABASE_SCHEMA.md): TEXT ids, INTEGER UTC epoch ms instants,
// local_date 'YYYY-MM-DD', weight in grams, distance in metres, durations in seconds.
const LOCAL_DATE = "GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'";
const BOOL = (col: string) => `${col} INTEGER NOT NULL DEFAULT 0 CHECK (${col} IN (0, 1))`;

const SQL = `
CREATE TABLE activity_categories (
  id TEXT PRIMARY KEY,
  key TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  sort_order INTEGER NOT NULL,
  tracking_mode TEXT NOT NULL CHECK (tracking_mode IN ('strength', 'cardio', 'interval', 'mobility', 'general')),
  ${BOOL('is_builtin')}
);

CREATE TABLE activity_types (
  id TEXT PRIMARY KEY,
  category_id TEXT NOT NULL REFERENCES activity_categories(id),
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  ${BOOL('supports_distance')},
  ${BOOL('is_builtin')},
  archived_at INTEGER
);
CREATE INDEX activity_types_category ON activity_types(category_id);

CREATE TABLE exercises (
  id TEXT PRIMARY KEY,
  category_id TEXT NOT NULL REFERENCES activity_categories(id),
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  description TEXT,
  instructions TEXT,
  equipment TEXT NOT NULL CHECK (equipment IN ('none', 'barbell', 'dumbbell', 'kettlebell', 'machine', 'cable', 'band', 'bodyweight', 'other')),
  measure TEXT NOT NULL CHECK (measure IN ('reps_weight', 'reps', 'hold', 'duration')),
  media_uri TEXT,
  ${BOOL('is_builtin')},
  archived_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX exercises_category ON exercises(category_id);

CREATE TABLE exercise_muscles (
  exercise_id TEXT NOT NULL REFERENCES exercises(id) ON DELETE CASCADE,
  muscle TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('primary', 'secondary')),
  PRIMARY KEY (exercise_id, muscle, role)
);
CREATE INDEX exercise_muscles_muscle ON exercise_muscles(muscle, role);

CREATE TABLE programs (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  target_audience TEXT,
  level TEXT NOT NULL CHECK (level IN ('beginner', 'intermediate', 'advanced')),
  objective TEXT,
  category_id TEXT REFERENCES activity_categories(id),
  days_per_week INTEGER CHECK (days_per_week BETWEEN 1 AND 7),
  duration_weeks INTEGER CHECK (duration_weeks > 0),
  equipment TEXT CHECK (equipment IN ('none', 'minimal', 'gym')),
  ${BOOL('is_builtin')},
  source_program_id TEXT REFERENCES programs(id),
  ${BOOL('is_active')},
  adopted_at INTEGER,
  archived_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE routines (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  description TEXT,
  activity_type_id TEXT NOT NULL REFERENCES activity_types(id),
  program_id TEXT REFERENCES programs(id) ON DELETE CASCADE,
  rounds INTEGER CHECK (rounds > 0),
  work_s INTEGER CHECK (work_s > 0),
  interval_rest_s INTEGER CHECK (interval_rest_s >= 0),
  ${BOOL('is_builtin')},
  archived_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE routine_items (
  id TEXT PRIMARY KEY,
  routine_id TEXT NOT NULL REFERENCES routines(id) ON DELETE CASCADE,
  position INTEGER NOT NULL CHECK (position >= 0),
  exercise_id TEXT REFERENCES exercises(id),
  target_sets INTEGER CHECK (target_sets > 0),
  target_reps_min INTEGER CHECK (target_reps_min > 0),
  target_reps_max INTEGER CHECK (target_reps_max >= target_reps_min),
  target_weight_g INTEGER CHECK (target_weight_g >= 0),
  target_hold_s INTEGER CHECK (target_hold_s > 0),
  target_duration_s INTEGER CHECK (target_duration_s > 0),
  target_distance_m INTEGER CHECK (target_distance_m > 0),
  rest_s INTEGER CHECK (rest_s >= 0),
  notes TEXT
);
CREATE INDEX routine_items_routine ON routine_items(routine_id, position);

CREATE TABLE program_days (
  id TEXT PRIMARY KEY,
  program_id TEXT NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  week_no INTEGER NOT NULL CHECK (week_no > 0),
  day_no INTEGER NOT NULL CHECK (day_no BETWEEN 1 AND 7),
  routine_id TEXT NOT NULL REFERENCES routines(id) ON DELETE CASCADE,
  label TEXT
);
CREATE INDEX program_days_program ON program_days(program_id, week_no, day_no);

CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
  activity_type_id TEXT NOT NULL REFERENCES activity_types(id),
  status TEXT NOT NULL CHECK (status IN ('in_progress', 'completed', 'discarded')),
  title TEXT NOT NULL,
  started_at INTEGER NOT NULL,
  ended_at INTEGER CHECK (ended_at IS NULL OR ended_at >= started_at),
  local_date TEXT NOT NULL CHECK (local_date ${LOCAL_DATE}),
  duration_s INTEGER CHECK (duration_s >= 0),
  intensity INTEGER CHECK (intensity BETWEEN 1 AND 10),
  notes TEXT,
  routine_id TEXT REFERENCES routines(id) ON DELETE SET NULL,
  scheduled_activity_id TEXT REFERENCES scheduled_activities(id) ON DELETE SET NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX sessions_one_active ON sessions(status) WHERE status = 'in_progress';
CREATE INDEX sessions_status_date ON sessions(status, local_date);
CREATE INDEX sessions_type_date ON sessions(activity_type_id, local_date);

CREATE TABLE scheduled_activities (
  id TEXT PRIMARY KEY,
  local_date TEXT NOT NULL CHECK (local_date ${LOCAL_DATE}),
  routine_id TEXT REFERENCES routines(id) ON DELETE CASCADE,
  activity_type_id TEXT REFERENCES activity_types(id),
  program_day_id TEXT REFERENCES program_days(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'completed', 'skipped')),
  session_id TEXT REFERENCES sessions(id) ON DELETE SET NULL,
  CHECK (routine_id IS NOT NULL OR activity_type_id IS NOT NULL)
);
CREATE INDEX scheduled_activities_date ON scheduled_activities(local_date);

CREATE TABLE session_exercises (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  exercise_id TEXT NOT NULL REFERENCES exercises(id) ON DELETE RESTRICT,
  position INTEGER NOT NULL CHECK (position >= 0),
  exercise_name TEXT NOT NULL,
  target_rest_s INTEGER CHECK (target_rest_s >= 0),
  notes TEXT
);
CREATE INDEX session_exercises_session ON session_exercises(session_id, position);
CREATE INDEX session_exercises_exercise ON session_exercises(exercise_id);

CREATE TABLE session_sets (
  id TEXT PRIMARY KEY,
  session_exercise_id TEXT NOT NULL REFERENCES session_exercises(id) ON DELETE CASCADE,
  position INTEGER NOT NULL CHECK (position >= 0),
  round_no INTEGER CHECK (round_no > 0),
  set_kind TEXT NOT NULL DEFAULT 'normal' CHECK (set_kind IN ('normal', 'warmup')),
  load_mode TEXT NOT NULL DEFAULT 'external' CHECK (load_mode IN ('external', 'bodyweight', 'weighted', 'assisted')),
  reps INTEGER CHECK (reps >= 0),
  weight_g INTEGER CHECK (weight_g >= 0),
  hold_s INTEGER CHECK (hold_s >= 0),
  rest_s INTEGER CHECK (rest_s >= 0),
  completed_at INTEGER
);
CREATE INDEX session_sets_exercise ON session_sets(session_exercise_id, position);

CREATE TABLE cardio_details (
  session_id TEXT PRIMARY KEY REFERENCES sessions(id) ON DELETE CASCADE,
  distance_m INTEGER CHECK (distance_m >= 0),
  steps INTEGER CHECK (steps >= 0),
  avg_hr_bpm INTEGER CHECK (avg_hr_bpm BETWEEN 20 AND 250),
  max_hr_bpm INTEGER CHECK (max_hr_bpm BETWEEN 20 AND 250),
  elevation_gain_m INTEGER CHECK (elevation_gain_m >= 0),
  resistance_level INTEGER CHECK (resistance_level >= 0),
  environment TEXT CHECK (environment IN ('indoor', 'outdoor'))
);

CREATE TABLE interval_details (
  session_id TEXT PRIMARY KEY REFERENCES sessions(id) ON DELETE CASCADE,
  rounds_planned INTEGER CHECK (rounds_planned > 0),
  rounds_completed INTEGER NOT NULL DEFAULT 0 CHECK (rounds_completed >= 0),
  work_s INTEGER CHECK (work_s > 0),
  rest_s INTEGER CHECK (rest_s >= 0)
);

CREATE TABLE metric_definitions (
  id TEXT PRIMARY KEY,
  key TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  unit TEXT,
  value_kind TEXT NOT NULL CHECK (value_kind IN ('integer', 'decimal', 'duration_s', 'distance_m', 'count')),
  ${BOOL('is_builtin')},
  archived_at INTEGER
);

CREATE TABLE session_metrics (
  session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  metric_id TEXT NOT NULL REFERENCES metric_definitions(id),
  value REAL NOT NULL,
  PRIMARY KEY (session_id, metric_id)
);

CREATE TABLE personal_records (
  id TEXT PRIMARY KEY,
  exercise_id TEXT REFERENCES exercises(id),
  activity_type_id TEXT REFERENCES activity_types(id),
  record_kind TEXT NOT NULL CHECK (record_kind IN ('max_weight', 'est_1rm', 'max_reps', 'max_set_volume', 'max_hold', 'longest_distance', 'longest_duration', 'best_pace')),
  value INTEGER NOT NULL CHECK (value >= 0),
  session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  set_id TEXT REFERENCES session_sets(id) ON DELETE CASCADE,
  achieved_at INTEGER NOT NULL,
  CHECK ((exercise_id IS NULL) <> (activity_type_id IS NULL))
);
CREATE INDEX personal_records_exercise ON personal_records(exercise_id, record_kind, achieved_at);
CREATE INDEX personal_records_activity ON personal_records(activity_type_id, record_kind, achieved_at);

CREATE TABLE goals (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('weekly_sessions', 'weekly_minutes', 'monthly_sessions', 'single_distance', 'exercise_record', 'body_weight', 'week_streak')),
  target_value INTEGER NOT NULL CHECK (target_value > 0),
  category_id TEXT REFERENCES activity_categories(id),
  activity_type_id TEXT REFERENCES activity_types(id),
  exercise_id TEXT REFERENCES exercises(id),
  start_date TEXT NOT NULL CHECK (start_date ${LOCAL_DATE}),
  due_date TEXT CHECK (due_date IS NULL OR due_date ${LOCAL_DATE}),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'achieved', 'archived')),
  achieved_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE body_measurements (
  id TEXT PRIMARY KEY,
  metric TEXT NOT NULL CHECK (metric IN ('weight', 'body_fat', 'waist', 'chest', 'hips', 'arm', 'thigh', 'calf', 'neck')),
  value INTEGER NOT NULL CHECK (value > 0),
  measured_at INTEGER NOT NULL,
  local_date TEXT NOT NULL CHECK (local_date ${LOCAL_DATE}),
  note TEXT
);
CREATE INDEX body_measurements_metric_date ON body_measurements(metric, local_date);

CREATE TABLE user_profile (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  display_name TEXT,
  fitness_level TEXT CHECK (fitness_level IN ('beginner', 'intermediate', 'advanced')),
  weight_unit TEXT NOT NULL DEFAULT 'kg' CHECK (weight_unit IN ('kg', 'lb')),
  distance_unit TEXT NOT NULL DEFAULT 'km' CHECK (distance_unit IN ('km', 'mi')),
  height_mm INTEGER CHECK (height_mm > 0),
  week_starts_on INTEGER NOT NULL DEFAULT 1 CHECK (week_starts_on BETWEEN 0 AND 6),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE profile_preferences (
  kind TEXT NOT NULL CHECK (kind IN ('preferred_category', 'objective', 'equipment')),
  value TEXT NOT NULL,
  PRIMARY KEY (kind, value)
);
`;

export const initialSchema: Migration = {
  version: 1,
  name: 'initial schema',
  up: (db) => db.exec(SQL),
};
