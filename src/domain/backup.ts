/** What a FitTrack backup file contains. Every table, every row. */
export type Backup = {
  app: 'fittrack';
  format: 1;
  /** `PRAGMA user_version` of the database it came from. */
  schemaVersion: number;
  /** Epoch ms. */
  exportedAt: number;
  tables: Record<string, Record<string, string | number | null>[]>;
};

export const BACKUP_APP = 'fittrack';
export const BACKUP_FORMAT = 1;

/** Tables and their columns, as the current database defines them. */
export type SchemaShape = { version: number; tables: Record<string, string[]> };

export type BackupCheck = { ok: true; backup: Backup } | { ok: false; reason: string };

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Checks a backup file's text against the current schema before anything is written.
 * Database constraints still apply when it is restored; this catches everything that can be
 * checked without the database, with a reason the user can act on.
 */
export function checkBackup(text: string, schema: SchemaShape): BackupCheck {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'This file is not a FitTrack backup (it is not valid JSON).' };
  }
  if (!isObject(data) || data.app !== BACKUP_APP) {
    return { ok: false, reason: 'This file is not a FitTrack backup.' };
  }
  if (data.format !== BACKUP_FORMAT) {
    return { ok: false, reason: 'This backup was made by a different version of FitTrack.' };
  }
  if (typeof data.schemaVersion !== 'number' || !Number.isInteger(data.schemaVersion)) {
    return { ok: false, reason: 'This backup is damaged (no schema version).' };
  }
  if (data.schemaVersion > schema.version) {
    return {
      ok: false,
      reason: 'This backup was made by a newer version of FitTrack. Update the app, then restore.',
    };
  }
  if (data.schemaVersion < schema.version) {
    return {
      ok: false,
      reason: 'This backup was made by an older version of FitTrack and cannot be restored here.',
    };
  }
  if (typeof data.exportedAt !== 'number' || !isObject(data.tables)) {
    return { ok: false, reason: 'This backup is damaged (missing parts).' };
  }

  for (const name of Object.keys(schema.tables)) {
    if (!(name in data.tables)) {
      return { ok: false, reason: `This backup is damaged (the ${name} table is missing).` };
    }
  }
  for (const [name, rows] of Object.entries(data.tables)) {
    const columns = schema.tables[name];
    if (!columns) return { ok: false, reason: `This backup has an unknown table (${name}).` };
    if (!Array.isArray(rows)) return { ok: false, reason: `This backup is damaged (${name}).` };
    const known = new Set(columns);
    for (const row of rows) {
      if (!isObject(row)) return { ok: false, reason: `This backup is damaged (${name}).` };
      for (const [column, value] of Object.entries(row)) {
        if (!known.has(column)) {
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
