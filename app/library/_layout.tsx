import { Stack } from 'expo-router';

import { colors } from '@/design';

export default function LibraryLayout() {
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
      <Stack.Screen name="index" options={{ title: 'Exercise library' }} />
      <Stack.Screen name="[id]" options={{ title: 'Exercise' }} />
      <Stack.Screen name="new" options={{ title: 'New exercise' }} />
    </Stack>
  );
}
