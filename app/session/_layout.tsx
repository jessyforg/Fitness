import { Stack } from 'expo-router';

import { colors } from '@/design';

export default function SessionLayout() {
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
      <Stack.Screen name="[id]" options={{ title: 'Session' }} />
      <Stack.Screen name="add-exercise" options={{ title: 'Add exercise' }} />
    </Stack>
  );
}
