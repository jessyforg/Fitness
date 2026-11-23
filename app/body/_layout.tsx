import { Stack } from 'expo-router';

import { useStackScreenOptions } from '@/design';

export default function BodyLayout() {
  const screenOptions = useStackScreenOptions();
  return (
    <Stack screenOptions={screenOptions}>
      <Stack.Screen name="index" options={{ title: 'Body measurements' }} />
    </Stack>
  );
}
