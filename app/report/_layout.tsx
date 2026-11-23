import { Stack } from 'expo-router';

import { useStackScreenOptions } from '@/design';

export default function ReportLayout() {
  const screenOptions = useStackScreenOptions();
  return (
    <Stack screenOptions={screenOptions}>
      <Stack.Screen name="[month]" options={{ title: 'Monthly report' }} />
    </Stack>
  );
}
