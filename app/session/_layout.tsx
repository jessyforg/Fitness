import { Stack } from 'expo-router';

import { useStackScreenOptions } from '@/design';

export default function SessionLayout() {
  const screenOptions = useStackScreenOptions();
  return (
    <Stack screenOptions={screenOptions}>
      <Stack.Screen name="[id]" options={{ title: 'Session' }} />
      <Stack.Screen name="add-exercise" options={{ title: 'Add exercise' }} />
    </Stack>
  );
}
