import path from 'node:path';

import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { createTestDb } from '@/db/testing/createTestDb';
import type { NodeDb } from '@/db/testing/nodeDriver';
import { devicePhotoStore } from '@/features/body';
import { addPhoto, listPhotos } from '@/features/body/photoRepository';

import { pickTextFile, shareTextFile } from './files';

jest.mock('./files', () => ({ shareTextFile: jest.fn(), pickTextFile: jest.fn() }));
jest.mock('@/features/body/photoFiles', () => ({
  devicePhotoStore: jest
    .requireActual<typeof import('@/features/body/memoryPhotoStore')>(
      '@/features/body/memoryPhotoStore',
    )
    .memoryPhotoStore(),
}));
const share = jest.mocked(shareTextFile);
const pick = jest.mocked(pickTextFile);
const store = devicePhotoStore as typeof devicePhotoStore & { files: Map<string, string> };

const APP_DIR = path.resolve(__dirname, '../../../app');

type TestGlobal = { __fittrackTestDb?: NodeDb };
const testGlobal = globalThis as TestGlobal;
afterEach(() => {
  delete testGlobal.__fittrackTestDb;
  share.mockReset();
  pick.mockReset();
  store.files.clear();
});

const photo = { sourceUri: 'file:///a.jpg', width: 3, height: 4, localDate: '2026-11-20' };

test('photos back up to their own file, which restores them on another phone', async () => {
  const source = await createTestDb();
  testGlobal.__fittrackTestDb = source;
  await addPhoto(source, store, photo, 1);
  await renderRouter(APP_DIR, { initialUrl: '/data' });
  await fireEvent.press(await screen.findByRole('button', { name: 'Back up photos' }));
  await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
  const [name, text] = share.mock.calls[0]!;
  expect(name).toMatch(/^fittrack-photos-\d{4}-\d{2}-\d{2}\.json$/);
  expect(JSON.parse(text)).toMatchObject({ kind: 'photos', photos: [{ localDate: '2026-11-20' }] });
  screen.unmount();

  // The data backup does not carry the image itself.
  const db = await createTestDb();
  testGlobal.__fittrackTestDb = db;
  store.files.clear();
  pick.mockResolvedValueOnce({ name, text });
  await renderRouter(APP_DIR, { initialUrl: '/data' });
  await fireEvent.press(await screen.findByRole('button', { name: 'Restore photos' }));
  expect(await screen.findByText('Restored 1 photo.')).toBeOnTheScreen();
  expect(await listPhotos(db)).toHaveLength(1);
  expect(store.files.size).toBe(1);
});

test('a data backup offered as a photo backup is refused with a clear reason', async () => {
  testGlobal.__fittrackTestDb = await createTestDb();
  pick.mockResolvedValueOnce({ name: 'x.json', text: '{"app":"fittrack","format":1}' });
  await renderRouter(APP_DIR, { initialUrl: '/data' });
  await fireEvent.press(await screen.findByRole('button', { name: 'Restore photos' }));
  expect(await screen.findByText(/This is a FitTrack data backup/)).toBeOnTheScreen();
});

test('with no photos, backing up says there is nothing to save', async () => {
  testGlobal.__fittrackTestDb = await createTestDb();
  await renderRouter(APP_DIR, { initialUrl: '/data' });
  await fireEvent.press(await screen.findByRole('button', { name: 'Back up photos' }));
  expect(await screen.findByText(/no progress photos/)).toBeOnTheScreen();
  expect(share).not.toHaveBeenCalled();
});
