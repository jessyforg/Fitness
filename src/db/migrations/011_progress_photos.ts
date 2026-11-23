import type { Migration } from '../driver';

/**
 * Progress photos. The image files live in the app's document folder (`progress-photos/`);
 * a row records the date and the file name. Nothing references a photo, so deleting one is a
 * real delete. Photos are backed up separately from the data backup (src/domain/photoBackup.ts).
 */
export const progressPhotos: Migration = {
  version: 11,
  name: 'progress photos',
  up: async (db) => {
    await db.exec(`
      CREATE TABLE progress_photos (
        id TEXT PRIMARY KEY,
        local_date TEXT NOT NULL,
        taken_at INTEGER NOT NULL,
        file_name TEXT NOT NULL,
        width INTEGER CHECK (width > 0),
        height INTEGER CHECK (height > 0),
        note TEXT,
        created_at INTEGER NOT NULL
      );
      CREATE INDEX progress_photos_date ON progress_photos(local_date, taken_at);
    `);
  },
};
