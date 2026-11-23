import { Stack } from 'expo-router';

import { useStackScreenOptions } from '@/design';

export default function GoalsLayout() {
  const screenOptions = useStackScreenOptions();
  return (
    <Stack screenOptions={screenOptions}>
      <Stack.Screen name="index" options={{ title: 'Goals' }} />
      <Stack.Screen name="edit" options={{ title: 'Goal' }} />
    </Stack>
  );
}
