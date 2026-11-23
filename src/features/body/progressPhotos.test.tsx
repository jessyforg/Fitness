import path from 'node:path';

import * as ImagePicker from 'expo-image-picker';
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { createTestDb } from '@/db/testing/createTestDb';
import type { NodeDb } from '@/db/testing/nodeDriver';

import { listPhotos } from './photoRepository';

jest.mock('./photoFiles', () => ({
  devicePhotoStore: jest
    .requireActual<typeof import('./memoryPhotoStore')>('./memoryPhotoStore')
    .memoryPhotoStore(),
}));
jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(async () => ({ granted: true })),
  launchCameraAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));

const APP_DIR = path.resolve(__dirname, '../../../app');
const library = ImagePicker.launchImageLibraryAsync as jest.Mock;
const camera = ImagePicker.launchCameraAsync as jest.Mock;
const cameraPermission = ImagePicker.requestCameraPermissionsAsync as jest.Mock;
const picked = (uri: string) => ({ canceled: false, assets: [{ uri, width: 900, height: 1200 }] });

type TestGlobal = { __fittrackTestDb?: NodeDb };
const testGlobal = globalThis as TestGlobal;
afterEach(() => {
  delete testGlobal.__fittrackTestDb;
  jest.clearAllMocks();
});

test('add two photos, compare them side by side, then delete one', async () => {
  const db = await createTestDb();
  testGlobal.__fittrackTestDb = db;
  await renderRouter(APP_DIR, { initialUrl: '/body' });
  expect(await screen.findByText(/Photos stay on this phone/)).toBeOnTheScreen();

  library.mockResolvedValueOnce(picked('file:///a.jpg'));
  await fireEvent.press(screen.getByRole('button', { name: 'Choose photo' }));
  camera.mockResolvedValueOnce(picked('file:///b.jpg'));
  await fireEvent.press(await screen.findByRole('button', { name: 'Take photo' }));
  // Waits go through the screen: polling the database mid-flow stalls the test renderer.
  await waitFor(() =>
    expect(screen.getAllByRole('checkbox', { name: /^Photo from / })).toHaveLength(2),
  );
  expect(cameraPermission).toHaveBeenCalledTimes(1);

  await fireEvent.press(screen.getAllByRole('checkbox', { name: /^Photo from / })[0]!);
  await fireEvent.press(screen.getAllByRole('checkbox', { name: /^Photo from / })[1]!);
  await fireEvent.press(await screen.findByRole('button', { name: 'Compare' }));
  expect(await screen.findByText('Same day')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Close Compare' }));

  // Keep only the first selected.
  await fireEvent.press(screen.getAllByRole('checkbox', { name: /^Photo from / })[1]!);
  await fireEvent.press(await screen.findByRole('button', { name: 'Delete photo' }));
  await fireEvent.press(await screen.findByRole('button', { name: 'Delete' }));
  await waitFor(() =>
    expect(screen.getAllByRole('checkbox', { name: /^Photo from / })).toHaveLength(1),
  );
  expect(await listPhotos(db)).toHaveLength(1);
});

test('cancelling the picker adds nothing; a refused camera says why', async () => {
  const db = await createTestDb();
  testGlobal.__fittrackTestDb = db;
  await renderRouter(APP_DIR, { initialUrl: '/body' });
  library.mockResolvedValueOnce({ canceled: true, assets: null });
  await fireEvent.press(await screen.findByRole('button', { name: 'Choose photo' }));
  cameraPermission.mockResolvedValueOnce({ granted: false });
  await fireEvent.press(screen.getByRole('button', { name: 'Take photo' }));
  expect(await screen.findByText(/needs the camera/)).toBeOnTheScreen();
  expect(camera).not.toHaveBeenCalled();
  expect(await listPhotos(db)).toEqual([]);
});
