import { checkPhotoBackup, makePhotoBackup, type BackedUpPhoto } from './photoBackup';

const photo: BackedUpPhoto = {
  id: 'p1',
  localDate: '2026-11-23',
  takenAt: 1,
  note: null,
  width: 1080,
  height: 1440,
  data: 'AAEC/w==',
};

test('a backup it made passes its own check', () => {
  const backup = makePhotoBackup([photo], 5);
  expect(checkPhotoBackup(JSON.stringify(backup))).toEqual({ ok: true, backup });
});

test('new photo backups are marked as Galaw', () => {
  expect(makePhotoBackup([], 5).app).toBe('galaw');
});

test('a photo backup made before the rename (app "fittrack") still passes', () => {
  const old = { ...makePhotoBackup([photo], 5), app: 'fittrack' };
  expect(checkPhotoBackup(JSON.stringify(old)).ok).toBe(true);
});

test('an empty backup is fine', () => {
  expect(checkPhotoBackup(JSON.stringify(makePhotoBackup([], 5))).ok).toBe(true);
});

test.each([
  ['not json', 'not valid JSON'],
  ['{"app":"other"}', 'not a Galaw photo backup'],
  ['{"app":"galaw","format":1,"tables":{}}', 'This is a Galaw data backup'],
  ['{"app":"galaw","kind":"photos","format":2,"exportedAt":1,"photos":[]}', 'different version'],
  ['{"app":"galaw","kind":"photos","format":1,"photos":[]}', 'missing parts'],
])('rejects %p', (text, reason) => {
  const check = checkPhotoBackup(text);
  expect(check.ok).toBe(false);
  if (!check.ok) expect(check.reason).toContain(reason);
});

test.each([
  { ...photo, id: '../../etc' },
  { ...photo, localDate: '2026-13-01' },
  { ...photo, data: 'not base64!' },
  { ...photo, data: '' },
  { ...photo, width: -1 },
  { ...photo, note: 5 },
])('rejects a damaged photo %#', (bad) => {
  const check = checkPhotoBackup(
    JSON.stringify(makePhotoBackup([photo, bad as unknown as BackedUpPhoto], 1)),
  );
  expect(check).toEqual({ ok: false, reason: 'This photo backup is damaged (photo 2).' });
});
