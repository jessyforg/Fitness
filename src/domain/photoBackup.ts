/**
 * The progress-photo backup: one JSON file holding every photo (as base64 JPEG) with its date.
 * Kept apart from the data backup so that one stays small; restoring it adds the photos that
 * are missing and never removes any.
 */
import { BACKUP_APP, isBackupApp, type LEGACY_BACKUP_APP } from './backup';
import { isLocalDate } from './dates';

export type BackedUpPhoto = {
  id: string;
  localDate: string;
  takenAt: number;
  note: string | null;
  width: number | null;
  height: number | null;
  /** The JPEG, base64-encoded. */
  data: string;
};

export type PhotoBackup = {
  /** "fittrack" in backups made before the app was renamed to Galaw. */
  app: typeof BACKUP_APP | typeof LEGACY_BACKUP_APP;
  kind: 'photos';
  format: 1;
  exportedAt: number;
  photos: BackedUpPhoto[];
};

export type PhotoBackupCheck = { ok: true; backup: PhotoBackup } | { ok: false; reason: string };

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;
const ID = /^[A-Za-z0-9:_-]{1,64}$/;
const optionalSize = (v: unknown) =>
  v === null || (typeof v === 'number' && Number.isInteger(v) && v > 0 && v < 100_000);

export function makePhotoBackup(photos: BackedUpPhoto[], exportedAt: number): PhotoBackup {
  return { app: BACKUP_APP, kind: 'photos', format: 1, exportedAt, photos };
}

/** Checks a photo backup file's text before anything is written. */
export function checkPhotoBackup(text: string): PhotoBackupCheck {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return {
      ok: false,
      reason: 'This file is not a Galaw photo backup (it is not valid JSON).',
    };
  }
  if (!isObject(data) || !isBackupApp(data.app)) {
    return { ok: false, reason: 'This file is not a Galaw photo backup.' };
  }
  if (data.kind !== 'photos') {
    return {
      ok: false,
      reason: 'This is a Galaw data backup. Restore it from "Restore from a backup" instead.',
    };
  }
  if (data.format !== 1) {
    return { ok: false, reason: 'This photo backup was made by a different version of Galaw.' };
  }
  if (typeof data.exportedAt !== 'number' || !Array.isArray(data.photos)) {
    return { ok: false, reason: 'This photo backup is damaged (missing parts).' };
  }
  for (const [i, p] of data.photos.entries()) {
    const ok =
      isObject(p) &&
      typeof p.id === 'string' &&
      ID.test(p.id) &&
      typeof p.localDate === 'string' &&
      isLocalDate(p.localDate) &&
      typeof p.takenAt === 'number' &&
      Number.isFinite(p.takenAt) &&
      (p.note === null || typeof p.note === 'string') &&
      optionalSize(p.width) &&
      optionalSize(p.height) &&
      typeof p.data === 'string' &&
      p.data.length > 0 &&
      BASE64.test(p.data);
    if (!ok) return { ok: false, reason: `This photo backup is damaged (photo ${i + 1}).` };
  }
  return { ok: true, backup: data as PhotoBackup };
}
