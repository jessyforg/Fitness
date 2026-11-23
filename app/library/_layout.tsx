import { Stack } from 'expo-router';

import { useStackScreenOptions } from '@/design';

export default function LibraryLayout() {
  const screenOptions = useStackScreenOptions();
  return (
    <Stack screenOptions={screenOptions}>
      <Stack.Screen name="index" options={{ title: 'Exercise library' }} />
      <Stack.Screen name="[id]" options={{ title: 'Exercise' }} />
      <Stack.Screen name="new" options={{ title: 'New exercise' }} />
    </Stack>
  );
}
