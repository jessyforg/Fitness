import type { TrackingMode } from '@/domain/catalog';

import { CardioTracker } from './CardioTracker';
import { IntervalTracker } from './IntervalTracker';
import { MobilityTracker } from './MobilityTracker';
import { SimpleTracker } from './SimpleTracker';
import { StrengthTracker } from './StrengthTracker';
import type { SessionDetail } from './types';

/**
 * Tracker for each tracking mode. A new mode adds one entry here; existing trackers are
 * untouched.
 */
const TRACKERS: Record<TrackingMode, (props: { session: SessionDetail }) => React.ReactNode> = {
  strength: StrengthTracker,
  cardio: CardioTracker,
  interval: IntervalTracker,
  mobility: MobilityTracker,
  general: SimpleTracker,
};

export function Tracker({ session }: { session: SessionDetail }) {
  const Component = TRACKERS[session.trackingMode];
  return <Component session={session} />;
}
