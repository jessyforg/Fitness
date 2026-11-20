import { notifyChange } from '@/db/changes';
import type { Db, SqlValue } from '@/db/driver';
import { migrate } from '@/db/migrate';
import { migrations } from '@/db/migrations';
import { BODY_METRIC_LABELS, bodyUnit, fromStored, type BodyMetric } from '@/domain/body';
import {
  BACKUP_APP,
  BACKUP_FORMAT,
  checkBackup,
  type Backup,
  type BackupCheck,
  type SchemaShape,
} from '@/domain/backup';
import { toCsv } from '@/domain/csv';
import { toLocalDate } from '@/domain/dates';
import { fromGrams, fromMetres, type DistanceUnit, type WeightUnit } from '@/domain/units';

async function tableNames(db: Db): Promise<string[]> {
  const rows = await db.all<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
  );
  return rows.map((r) => r.name);
}

/** Tables and columns of this database, for checking a backup against it. */
export async function schemaShape(db: Db): Promise<SchemaShape> {
  const version = (await db.get<{ user_version: number }>('PRAGMA user_version'))?.user_version;
  const tables: Record<string, string[]> = {};
  for (const name of await tableNames(db)) {
    const columns = await db.all<{ name: string }>(`PRAGMA table_info(${quote(name)})`);
    tables[name] = columns.map((c) => c.name);
  }
  return { version: version ?? 0, tables };
}

const quote = (identifier: string) => `"${identifier.replace(/"/g, '""')}"`;

/**
 * Tables ordered parents first (by foreign keys). Cycles (sessions ↔ scheduled activities)
 * are broken arbitrarily; deferred foreign keys cover them.
 */
async function parentFirst(db: Db, names: string[]): Promise<string[]> {
  const parents = new Map<string, Set<string>>();
  for (const name of names) {
    const fks = await db.all<{ table: string }>(`PRAGMA foreign_key_list(${quote(name)})`);
    parents.set(name, new Set(fks.map((f) => f.table).filter((t) => t !== name)));
  }
  const ordered: string[] = [];
  const visiting = new Set<string>();
  const visit = (name: string) => {
    if (ordered.includes(name) || visiting.has(name)) return;
    visiting.add(name);
    for (const parent of parents.get(name) ?? []) visit(parent);
    visiting.delete(name);
    ordered.push(name);
  };
  names.forEach(visit);
  return ordered;
}

/** Every row of every table. */
export async function exportBackup(db: Db, now: number): Promise<Backup> {
  const shape = await schemaShape(db);
  const tables: Backup['tables'] = {};
  for (const name of Object.keys(shape.tables)) {
    tables[name] = await db.all(`SELECT * FROM ${quote(name)} ORDER BY rowid`);
  }
  return {
    app: BACKUP_APP,
    format: BACKUP_FORMAT,
    schemaVersion: shape.version,
    exportedAt: now,
    tables,
  };
}

/** Checks a backup file's text against this database. Writes nothing. */
export async function checkBackupText(db: Db, text: string): Promise<BackupCheck> {
  return checkBackup(text, await schemaShape(db));
}

export class RestoreError extends Error {}

/**
 * Replaces all data with a checked backup in one transaction: the database is rebuilt at the
 * backup's version, its rows go in, and any newer migrations run over them, as they would have
 * on the phone that made it. If anything fails, everything rolls back and the current data
 * stays as it was.
 */
export async function restoreBackup(db: Db, backup: Backup): Promise<void> {
  const before = await tableNames(db);
  let after: string[] = [];
  try {
    await db.transaction(async (tx) => {
      await tx.exec('PRAGMA defer_foreign_keys = ON');
      await dropAll(tx, before);
      await migrate(tx, migrations.slice(0, backup.schemaVersion));
      const shape = await schemaShape(tx);
      for (const name of Object.keys(backup.tables)) {
        if (!shape.tables[name]) throw new Error(`unknown table ${name}`);
      }
      const order = await parentFirst(tx, Object.keys(shape.tables));
      // The rebuild seeded the catalogue; the backup has its own copy of every row.
      for (const name of [...order].reverse()) await tx.run(`DELETE FROM ${quote(name)}`);
      for (const name of order) {
        const rows = backup.tables[name];
        if (!rows) throw new Error(`the ${name} table is missing`);
        for (const row of rows) {
          const columns = Object.keys(row);
          if (columns.length === 0) continue;
          await tx.run(
            `INSERT INTO ${quote(name)} (${columns.map(quote).join(', ')})
             VALUES (${columns.map(() => '?').join(', ')})`,
            columns.map((c) => row[c] as SqlValue),
          );
        }
      }
      await migrate(tx, migrations);
      after = await tableNames(tx);
    });
  } catch (e) {
    throw new RestoreError(
      `The backup could not be restored, and nothing was changed. (${e instanceof Error ? e.message : String(e)})`,
    );
  }
  notifyChange([...new Set([...before, ...after])]);
}

/** Drops every table, children first, and marks the database as empty (version 0). */
async function dropAll(tx: Db, names: string[]): Promise<void> {
  const order = await parentFirst(tx, names);
  for (const name of [...order].reverse()) await tx.exec(`DROP TABLE ${quote(name)}`);
  await tx.exec('PRAGMA user_version = 0');
}

/** Deletes everything and recreates the database as on a fresh install. */
export async function resetAllData(db: Db): Promise<void> {
  const names = await tableNames(db);
  await db.transaction(async (tx) => {
    await tx.exec('PRAGMA defer_foreign_keys = ON');
    await dropAll(tx, names);
    // In the same transaction, so a failure leaves the old data rather than an empty database.
    await migrate(tx, migrations);
  });
  notifyChange(names);
}

type Units = { weight: WeightUnit; distance: DistanceUnit };

const round = (n: number, places: number) => Math.round(n * 10 ** places) / 10 ** places;
const time = (ms: number) => new Date(ms).toTimeString().slice(0, 5);

/** One row per finished session. */
export async function sessionsCsv(db: Db, units: Units): Promise<string> {
  const rows = await db.all<{
    local_date: string;
    started_at: number;
    title: string;
    activity: string;
    category: string;
    duration_s: number | null;
    distance_m: number | null;
    intensity: number | null;
    sets: number;
    volume_g: number;
    notes: string | null;
  }>(
    `SELECT s.local_date, s.started_at, s.title, t.name AS activity, c.name AS category,
            s.duration_s, cd.distance_m, s.intensity, s.notes,
            (SELECT COUNT(*) FROM session_sets ss JOIN session_exercises se ON se.id = ss.session_exercise_id
               WHERE se.session_id = s.id AND ss.completed_at IS NOT NULL AND ss.set_kind = 'normal'
               AND ss.round_no IS NULL) AS sets,
            (SELECT COALESCE(SUM(ss.reps * ss.weight_g), 0) FROM session_sets ss
               JOIN session_exercises se ON se.id = ss.session_exercise_id
               WHERE se.session_id = s.id AND ss.completed_at IS NOT NULL AND ss.set_kind = 'normal'
               AND ss.load_mode = 'external' AND ss.reps IS NOT NULL AND ss.weight_g IS NOT NULL) AS volume_g
     FROM sessions s
     JOIN activity_types t ON t.id = s.activity_type_id
     JOIN activity_categories c ON c.id = t.category_id
     LEFT JOIN cardio_details cd ON cd.session_id = s.id
     WHERE s.status = 'completed'
     ORDER BY s.started_at`,
  );
  return toCsv(
    [
      'date',
      'start_time',
      'title',
      'activity',
      'category',
      'duration_min',
      `distance_${units.distance}`,
      'intensity',
      'completed_sets',
      `volume_${units.weight}`,
      'notes',
    ],
    rows.map((r) => [
      r.local_date,
      time(r.started_at),
      r.title,
      r.activity,
      r.category,
      r.duration_s === null ? null : round(r.duration_s / 60, 2),
      r.distance_m === null ? null : round(fromMetres(r.distance_m, units.distance), 3),
      r.intensity,
      r.sets,
      r.volume_g ? round(fromGrams(r.volume_g, units.weight), 1) : 0,
      r.notes,
    ]),
  );
}

/** One row per set of finished sessions, including warm-ups and unticked sets (marked). */
export async function setsCsv(db: Db, units: Units): Promise<string> {
  const rows = await db.all<{
    local_date: string;
    title: string;
    exercise_name: string;
    position: number;
    set_kind: string;
    load_mode: string;
    weight_g: number | null;
    reps: number | null;
    hold_s: number | null;
    round_no: number | null;
    completed_at: number | null;
  }>(
    `SELECT s.local_date, s.title, se.exercise_name, ss.position, ss.set_kind, ss.load_mode,
            ss.weight_g, ss.reps, ss.hold_s, ss.round_no, ss.completed_at
     FROM session_sets ss
     JOIN session_exercises se ON se.id = ss.session_exercise_id
     JOIN sessions s ON s.id = se.session_id
     WHERE s.status = 'completed'
     ORDER BY s.started_at, se.position, ss.position`,
  );
  return toCsv(
    [
      'date',
      'session',
      'exercise',
      'set',
      'kind',
      'load',
      `weight_${units.weight}`,
      'reps',
      'hold_s',
      'round',
      'completed',
    ],
    rows.map((r) => [
      r.local_date,
      r.title,
      r.exercise_name,
      r.round_no === null ? r.position + 1 : null,
      r.set_kind,
      r.load_mode,
      r.weight_g === null ? null : round(fromGrams(r.weight_g, units.weight), 2),
      r.reps,
      r.hold_s,
      r.round_no,
      r.completed_at === null ? 'no' : 'yes',
    ]),
  );
}

export async function bodyCsv(db: Db, units: Units): Promise<string> {
  const rows = await db.all<{
    local_date: string;
    metric: BodyMetric;
    value: number;
    note: string | null;
  }>(
    'SELECT local_date, metric, value, note FROM body_measurements ORDER BY local_date, measured_at',
  );
  return toCsv(
    ['date', 'measurement', 'value', 'unit', 'note'],
    rows.map((r) => [
      r.local_date,
      BODY_METRIC_LABELS[r.metric],
      round(fromStored(r.metric, r.value, units), 2),
      bodyUnit(r.metric, units),
      r.note,
    ]),
  );
}

/** "fittrack-backup-2026-11-20.json" and similar. */
export function exportFileName(kind: string, extension: string, now: number): string {
  return `fittrack-${kind}-${toLocalDate(now)}.${extension}`;
}
