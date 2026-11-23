import type { TrackingMode } from '@/domain/catalog';

import type { ColorToken } from './tokens';

/**
 * Each kind of activity wears one plate colour everywhere it appears (history, calendar,
 * Track): blue for lifting, red for cardio, yellow for intervals, green for mobility.
 */
export const TRACKING_TONE: Record<TrackingMode, ColorToken> = {
  strength: 'plateBlue',
  cardio: 'plateRed',
  interval: 'plateYellow',
  mobility: 'plateGreen',
  general: 'plateWhite',
};
