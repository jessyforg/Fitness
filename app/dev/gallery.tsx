import { Redirect } from 'expo-router';

import GalleryScreen from '@/features/dev/GalleryScreen';

/** Development-only route; release builds (e.g. via a deep link) are sent home. */
export default function GalleryRoute() {
  if (!__DEV__) return <Redirect href="/" />;
  return <GalleryScreen />;
}
