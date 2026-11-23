import { Stack } from 'expo-router';

import { useStackScreenOptions } from '@/design';

export default function ProgramLayout() {
  const screenOptions = useStackScreenOptions();
  return (
    <Stack screenOptions={screenOptions}>
      <Stack.Screen name="[id]" options={{ title: 'Program' }} />
    </Stack>
  );
}
