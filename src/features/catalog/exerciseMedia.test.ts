import fs from 'node:fs';
import path from 'node:path';

import { EXERCISE_MEDIA } from './exerciseMedia.generated';
import { exerciseFrames, MEDIA_CREDIT } from './exerciseMedia';

describe('exerciseFrames', () => {
  test('returns the three frames for a known drawing', () => {
    const frames = exerciseFrames('workout-guide:bench-press');
    expect(frames).toHaveLength(3);
    expect(frames).toEqual(EXERCISE_MEDIA['bench-press']);
  });

  test.each([null, '', 'workout-guide:not-a-real-slug', 'other-source:bench-press', 'bench-press'])(
    'returns null for %p',
    (uri) => {
      expect(exerciseFrames(uri)).toBeNull();
    },
  );

  test('the generated map covers the imported drawings', () => {
    expect(Object.keys(EXERCISE_MEDIA)).toHaveLength(289);
  });
});

test('the credit names the creator, the source, the licence and the change made', () => {
  expect(MEDIA_CREDIT.creator).toBe('Bryl Lim');
  expect(MEDIA_CREDIT.licence).toBe('CC BY-SA 4.0');
  expect(MEDIA_CREDIT.licenceUrl).toBe('https://creativecommons.org/licenses/by-sa/4.0/');
  expect(MEDIA_CREDIT.adaptedFrom).toBe('Everkinetic');
  expect(MEDIA_CREDIT.changes).toMatch(/256/);
});

test('the asset folder records the exact upstream source and the per-frame change history', () => {
  const dir = path.resolve(__dirname, '../../../assets/exercises/workout-guide');
  const source = fs.readFileSync(path.join(dir, 'SOURCE.md'), 'utf8');
  expect(source).toMatch(/aac599224bb9780305239607ef98540b7e0ce389/);
  expect(source).toMatch(/CC BY-SA 4\.0/);
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'upstream-manifest.json'), 'utf8'));
  expect(manifest).toHaveLength(Object.keys(EXERCISE_MEDIA).length);
  expect(manifest.every((e: { frames: unknown[] }) => e.frames.length === 3)).toBe(true);
});

test('the credit states that FitTrack’s resized drawings are also CC BY-SA 4.0', () => {
  expect(MEDIA_CREDIT.adaptationNotice).toMatch(
    /resized drawings in FitTrack are also licensed under CC BY-SA 4\.0/,
  );
});
