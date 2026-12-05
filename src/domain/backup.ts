/** What a Galaw backup file contains. Every table, every row. */
export type Backup = {
  /** "fittrack" in backups made before the app was renamed to Galaw. */
  app: typeof BACKUP_APP | typeof LEGACY_BACKUP_APP;
  format: 1;
  /** `PRAGMA user_version` of the database it came from. */
  schemaVersion: number;
  /** Epoch ms. */
  exportedAt: number;
  tables: Record<string, Record<string, string | number | null>[]>;
};

export const BACKUP_APP = 'galaw';
/** The app's name before it became Galaw. Its backups restore unchanged. */
export const LEGACY_BACKUP_APP = 'fittrack';
export const isBackupApp = (app: unknown) => app === BACKUP_APP || app === LEGACY_BACKUP_APP;
export const BACKUP_FORMAT = 1;
/**
 * The first database version that could make a backup (Phase 7). Older backups are restored by
 * rebuilding the database at their version and running the newer migrations over them.
 */
export const OLDEST_BACKUP_SCHEMA = 7;

/** Tables and their columns, as the current database defines them. */
export type SchemaShape = { version: number; tables: Record<string, string[]> };

export type BackupCheck = { ok: true; backup: Backup } | { ok: false; reason: string };

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Checks a backup file's text against the current schema before anything is written. Backups
 * from an older version (down to OLDEST_BACKUP_SCHEMA) get the same checks except for table
 * and column names, which the restore checks.
 * Database constraints still apply when it is restored; this catches everything that can be
 * checked without the database, with a reason the user can act on.
 */
export function checkBackup(text: string, schema: SchemaShape): BackupCheck {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'This file is not a Galaw backup (it is not valid JSON).' };
  }
  if (!isObject(data) || !isBackupApp(data.app)) {
    return { ok: false, reason: 'This file is not a Galaw backup.' };
  }
  if (data.format !== BACKUP_FORMAT) {
    return { ok: false, reason: 'This backup was made by a different version of Galaw.' };
  }
  if (typeof data.schemaVersion !== 'number' || !Number.isInteger(data.schemaVersion)) {
    return { ok: false, reason: 'This backup is damaged (no schema version).' };
  }
  if (data.schemaVersion > schema.version) {
    return {
      ok: false,
      reason: 'This backup was made by a newer version of Galaw. Update the app, then restore.',
    };
  }
  if (data.schemaVersion < OLDEST_BACKUP_SCHEMA) {
    return { ok: false, reason: 'This backup is damaged (unknown schema version).' };
  }
  // A backup from an older version has that version's tables and columns; the restore checks
  // them against a database rebuilt at that version, and rolls back if anything does not fit.
  const current = data.schemaVersion === schema.version;
  if (typeof data.exportedAt !== 'number' || !isObject(data.tables)) {
    return { ok: false, reason: 'This backup is damaged (missing parts).' };
  }

  for (const name of current ? Object.keys(schema.tables) : []) {
    if (!(name in data.tables)) {
      return { ok: false, reason: `This backup is damaged (the ${name} table is missing).` };
    }
  }
  for (const [name, rows] of Object.entries(data.tables)) {
    const columns = schema.tables[name];
    if (current && !columns) {
      return { ok: false, reason: `This backup has an unknown table (${name}).` };
    }
    if (!Array.isArray(rows)) return { ok: false, reason: `This backup is damaged (${name}).` };
    const known = current ? new Set(columns) : null;
    for (const row of rows) {
      if (!isObject(row)) return { ok: false, reason: `This backup is damaged (${name}).` };
      for (const [column, value] of Object.entries(row)) {
        if (known && !known.has(column)) {
          return { ok: false, reason: `This backup has an unknown column (${name}.${column}).` };
        }
        const valid =
          value === null ||
          typeof value === 'string' ||
          (typeof value === 'number' && Number.isFinite(value));
        if (!valid) {
          return { ok: false, reason: `This backup is damaged (${name}.${column}).` };
        }
      }
    }
  }
  return { ok: true, backup: data as Backup };
}

/** Rows per table, for the confirmation before restoring. */
export function backupCounts(backup: Backup): Record<string, number> {
  return Object.fromEntries(Object.entries(backup.tables).map(([t, rows]) => [t, rows.length]));
}
