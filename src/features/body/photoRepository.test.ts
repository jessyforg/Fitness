import { subscribeChanges } from '@/db/changes';
import { createTestDb } from '@/db/testing/createTestDb';

import { memoryPhotoStore } from './memoryPhotoStore';
import { addPhoto, deletePhoto, exportPhotos, listPhotos, restorePhotos } from './photoRepository';

const photo = (sourceUri: string, localDate: string) => ({
  sourceUri,
  width: null,
  height: null,
  localDate,
});

test('adding copies the file and records it; deleting removes both', async () => {
  const db = await createTestDb();
  const store = memoryPhotoStore();
  const changes: string[][] = [];
  const stop = subscribeChanges((t) => changes.push(t));
  const id = await addPhoto(
    db,
    store,
    { sourceUri: 'file:///picked.jpg', width: 1080, height: 1440, localDate: '2026-11-23' },
    10,
  );
  stop();
  const [first] = await listPhotos(db);
  expect(first).toMatchObject({ id, localDate: '2026-11-23', fileName: `${id}.jpg`, width: 1080 });
  expect(store.files.has(`${id}.jpg`)).toBe(true);
  expect(changes).toEqual([['progress_photos']]);

  await deletePhoto(db, store, first!);
  expect(await listPhotos(db)).toEqual([]);
  expect(store.files.size).toBe(0);
});

test('lists newest first', async () => {
  const db = await createTestDb();
  const store = memoryPhotoStore();
  for (const d of ['2026-11-01', '2026-11-20', '2026-11-10']) {
    await addPhoto(db, store, photo(d, d), 1);
  }
  expect((await listPhotos(db)).map((p) => p.localDate)).toEqual([
    '2026-11-20',
    '2026-11-10',
    '2026-11-01',
  ]);
});

test('a photo backup restores onto an empty phone, and again changes nothing', async () => {
  const source = await createTestDb();
  const sourceStore = memoryPhotoStore();
  await addPhoto(source, sourceStore, photo('a', '2026-11-01'), 1);
  await addPhoto(source, sourceStore, photo('b', '2026-11-02'), 2);
  const { backup, missing } = await exportPhotos(source, sourceStore, 3);
  expect(missing).toBe(0);
  expect(backup.photos).toHaveLength(2);

  const db = await createTestDb();
  const store = memoryPhotoStore();
  expect(await restorePhotos(db, store, JSON.parse(JSON.stringify(backup)), 4)).toBe(2);
  expect((await listPhotos(db)).map((p) => p.localDate)).toEqual(['2026-11-02', '2026-11-01']);
  expect([...store.files.values()].sort()).toEqual([...sourceStore.files.values()].sort());
  expect(await restorePhotos(db, store, backup, 5)).toBe(0);
});

test('restoring fills in a file that a data restore left missing', async () => {
  const db = await createTestDb();
  const store = memoryPhotoStore();
  await addPhoto(db, store, photo('a', '2026-11-01'), 1);
  const { backup } = await exportPhotos(db, store, 2);
  store.files.clear(); // the rows came back with the data backup; the files did not
  expect(await exportPhotos(db, store, 3)).toMatchObject({ missing: 1 });
  expect(await restorePhotos(db, store, backup, 4)).toBe(1);
  expect(store.files.size).toBe(1);
  expect(await listPhotos(db)).toHaveLength(1);
});
