import type { ImageSourcePropType } from 'react-native';

import { EXERCISE_MEDIA } from './exerciseMedia.generated';

const WORKOUT_GUIDE = 'workout-guide:';

/**
 * The three movement frames for an exercise's `media_uri`, or null when it has no drawing.
 * Unknown schemes or slugs are treated as "no drawing" so bad data never breaks a screen.
 */
export function exerciseFrames(mediaUri: string | null): readonly ImageSourcePropType[] | null {
  if (!mediaUri?.startsWith(WORKOUT_GUIDE)) return null;
  return EXERCISE_MEDIA[mediaUri.slice(WORKOUT_GUIDE.length)] ?? null;
}

/** Attribution required by CC BY-SA 4.0, shown by DrawingCreditLine at the end of the library. */
export const MEDIA_CREDIT = {
  creator: 'Bryl Lim',
  creatorUrl: 'https://bryllim.com',
  project: 'workout-guide',
  // Pinned to the imported commit so the credited source cannot drift.
  projectUrl:
    'https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389',
  adaptedFrom: 'Everkinetic',
  adaptedFromUrl: 'https://github.com/everkinetic/data',
  licence: 'CC BY-SA 4.0',
  licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
  changes: 'Resized to 256 × 256 px and converted to WebP for the app.',
  adaptationNotice: 'The resized drawings in FitTrack are also licensed under CC BY-SA 4.0.',
} as const;
