import { Tabs } from 'expo-router';
import {
  CalendarDays,
  ChartLine,
  CirclePlay,
  House,
  User,
  type LucideIcon,
} from 'lucide-react-native';
import type { ColorValue } from 'react-native';

import { colors, typography } from '@/design';

function tabIcon(Icon: LucideIcon) {
  return function TabIcon({ color, size }: { color: ColorValue; size: number }) {
    return <Icon color={color} size={size} />;
  };
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
        tabBarLabelStyle: {
          fontSize: typography.label.fontSize,
          fontWeight: typography.label.fontWeight,
        },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: tabIcon(House) }} />
      <Tabs.Screen name="plans" options={{ title: 'Plans', tabBarIcon: tabIcon(CalendarDays) }} />
      <Tabs.Screen name="track" options={{ title: 'Track', tabBarIcon: tabIcon(CirclePlay) }} />
      <Tabs.Screen
        name="insights"
        options={{ title: 'Insights', tabBarIcon: tabIcon(ChartLine) }}
      />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: tabIcon(User) }} />
    </Tabs>
  );
}
