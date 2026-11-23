import { Stack } from 'expo-router';

import { useStackScreenOptions } from '@/design';

export default function RoutineLayout() {
  const screenOptions = useStackScreenOptions();
  return (
    <Stack screenOptions={screenOptions}>
      <Stack.Screen name="[id]" options={{ title: 'Routine' }} />
      <Stack.Screen name="new" options={{ title: 'New routine' }} />
      <Stack.Screen name="edit" options={{ title: 'Edit routine' }} />
    </Stack>
  );
}
