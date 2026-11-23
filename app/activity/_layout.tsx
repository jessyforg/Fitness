import { Stack } from 'expo-router';

import { useStackScreenOptions } from '@/design';

export default function ActivityLayout() {
  const screenOptions = useStackScreenOptions();
  return (
    <Stack screenOptions={screenOptions}>
      <Stack.Screen name="new" options={{ title: 'New activity' }} />
    </Stack>
  );
}
