import { Directory, File, Paths } from 'expo-file-system';

/**
 * Where progress photos live: `progress-photos/` in the app's private document folder. No
 * storage permission is needed and nothing else on the phone can see them. The only module
 * that touches photo files.
 */
export type PhotoStore = {
  /** Copies a picked or taken image into the photo folder under `fileName`. */
  save(sourceUri: string, fileName: string): Promise<void>;
  remove(fileName: string): void;
  exists(fileName: string): boolean;
  uri(fileName: string): string;
  readBase64(fileName: string): Promise<string>;
  writeBase64(fileName: string, data: string): Promise<void>;
  /** Deletes every photo file (used by "Delete all data"). */
  removeAll(): void;
};

function folder(): Directory {
  const dir = new Directory(Paths.document, 'progress-photos');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

export const devicePhotoStore: PhotoStore = {
  async save(sourceUri, fileName) {
    const target = new File(folder(), fileName);
    if (target.exists) target.delete();
    await new File(sourceUri).copy(target);
  },
  remove(fileName) {
    const file = new File(folder(), fileName);
    if (file.exists) file.delete();
  },
  exists(fileName) {
    return new File(folder(), fileName).exists;
  },
  uri(fileName) {
    return new File(folder(), fileName).uri;
  },
  readBase64(fileName) {
    return new File(folder(), fileName).base64();
  },
  async writeBase64(fileName, data) {
    const file = new File(folder(), fileName);
    if (file.exists) file.delete();
    file.create();
    await file.write(data, { encoding: 'base64' });
  },
  removeAll() {
    const dir = new Directory(Paths.document, 'progress-photos');
    if (dir.exists) dir.delete();
  },
};
