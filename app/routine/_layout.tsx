import { Stack } from 'expo-router';

import { colors } from '@/design';

export default function RoutineLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: true,
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.textPrimary,
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      <Stack.Screen name="[id]" options={{ title: 'Routine' }} />
      <Stack.Screen name="new" options={{ title: 'New routine' }} />
      <Stack.Screen name="edit" options={{ title: 'Edit routine' }} />
    </Stack>
  );
}
