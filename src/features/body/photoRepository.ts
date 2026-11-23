import { notifyChange } from '@/db/changes';
import type { Db } from '@/db/driver';
import { makePhotoBackup, type PhotoBackup } from '@/domain/photoBackup';
import { newId } from '@/lib/ids';

import type { PhotoStore } from './photoFiles';

export type ProgressPhoto = {
  id: string;
  localDate: string;
  takenAt: number;
  fileName: string;
  width: number | null;
  height: number | null;
  note: string | null;
};

type Row = {
  id: string;
  local_date: string;
  taken_at: number;
  file_name: string;
  width: number | null;
  height: number | null;
  note: string | null;
};

const toPhoto = (r: Row): ProgressPhoto => ({
  id: r.id,
  localDate: r.local_date,
  takenAt: r.taken_at,
  fileName: r.file_name,
  width: r.width,
  height: r.height,
  note: r.note,
});

/** Every progress photo, newest first. */
export async function listPhotos(db: Db): Promise<ProgressPhoto[]> {
  const rows = await db.all<Row>(
    'SELECT * FROM progress_photos ORDER BY local_date DESC, taken_at DESC, id',
  );
  return rows.map(toPhoto);
}

/** Copies the image into FitTrack's photo folder, then records it. */
export async function addPhoto(
  db: Db,
  store: PhotoStore,
  input: { sourceUri: string; width: number | null; height: number | null; localDate: string },
  now: number,
): Promise<string> {
  const id = newId();
  const fileName = `${id}.jpg`;
  await store.save(input.sourceUri, fileName);
  try {
    await db.run(
      `INSERT INTO progress_photos (id, local_date, taken_at, file_name, width, height, note, created_at)
       VALUES (?, ?, ?, ?, ?, ?, NULL, ?)`,
      [id, input.localDate, now, fileName, input.width, input.height, now],
    );
  } catch (error) {
    store.remove(fileName);
    throw error;
  }
  notifyChange(['progress_photos']);
  return id;
}

export async function deletePhoto(db: Db, store: PhotoStore, photo: ProgressPhoto): Promise<void> {
  await db.run('DELETE FROM progress_photos WHERE id = ?', [photo.id]);
  store.remove(photo.fileName);
  notifyChange(['progress_photos']);
}

/** Every photo whose file is on this phone, ready to save as a photo backup. */
export async function exportPhotos(
  db: Db,
  store: PhotoStore,
  now: number,
): Promise<{ backup: PhotoBackup; missing: number }> {
  const photos = await listPhotos(db);
  const present = photos.filter((p) => store.exists(p.fileName));
  const backed = [];
  for (const p of present) {
    backed.push({
      id: p.id,
      localDate: p.localDate,
      takenAt: p.takenAt,
      note: p.note,
      width: p.width,
      height: p.height,
      data: await store.readBase64(p.fileName),
    });
  }
  return { backup: makePhotoBackup(backed, now), missing: photos.length - present.length };
}

/**
 * Adds the backup's photos that this phone lacks (no row, or a row whose file is missing).
 * Photos already here are left alone and none are removed. Returns how many were added.
 */
export async function restorePhotos(
  db: Db,
  store: PhotoStore,
  backup: PhotoBackup,
  now: number,
): Promise<number> {
  const existing = new Map((await listPhotos(db)).map((p) => [p.id, p]));
  const toAdd = backup.photos.filter((p) => {
    const here = existing.get(p.id);
    return !here || !store.exists(here.fileName);
  });
  const fresh: string[] = [];
  try {
    for (const p of toAdd) {
      const here = existing.get(p.id);
      const fileName = here?.fileName ?? `${p.id}.jpg`;
      await store.writeBase64(fileName, p.data);
      if (!here) fresh.push(fileName);
    }
    await db.transaction(async (tx) => {
      for (const p of toAdd) {
        if (existing.has(p.id)) continue;
        await tx.run(
          `INSERT INTO progress_photos
             (id, local_date, taken_at, file_name, width, height, note, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [p.id, p.localDate, p.takenAt, `${p.id}.jpg`, p.width, p.height, p.note, now],
        );
      }
    });
  } catch (error) {
    // Files for rows that were never saved would be invisible; remove them.
    for (const name of fresh) store.remove(name);
    throw error;
  }
  notifyChange(['progress_photos']);
  return toAdd.length;
}
