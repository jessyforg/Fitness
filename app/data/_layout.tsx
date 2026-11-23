import { Stack } from 'expo-router';

import { useStackScreenOptions } from '@/design';

export default function DataLayout() {
  const screenOptions = useStackScreenOptions();
  return (
    <Stack screenOptions={screenOptions}>
      <Stack.Screen name="index" options={{ title: 'Your data' }} />
    </Stack>
  );
}
