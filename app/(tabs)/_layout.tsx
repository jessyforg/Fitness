import { Tabs } from 'expo-router';
import {
  CalendarDays,
  ChartLine,
  CirclePlay,
  House,
  User,
  type LucideIcon,
} from 'lucide-react-native';
import { useWindowDimensions, type ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, TAB_LABEL_MAX_SCALE, tabBarHeight, Text, typography } from '@/design';

function tabIcon(Icon: LucideIcon) {
  return function TabIcon({ color, size }: { color: ColorValue; size: number }) {
    return <Icon color={color} size={size} />;
  };
}

function tabLabel(title: string) {
  return function TabLabel({ color }: { color: ColorValue }) {
    // Capped scaling plus shrink-to-fit keeps long labels readable at the largest font sizes.
    return (
      <Text
        variant="label"
        numberOfLines={1}
        adjustsFontSizeToFit
        maxFontSizeMultiplier={TAB_LABEL_MAX_SCALE}
        style={{ color, fontWeight: typography.label.fontWeight }}
      >
        {title}
      </Text>
    );
  };
}

function options(title: string, icon: LucideIcon) {
  return { title, tabBarIcon: tabIcon(icon), tabBarLabel: tabLabel(title) };
}

export default function TabsLayout() {
  const { fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          height: tabBarHeight(fontScale, insets.bottom),
        },
      }}
    >
      <Tabs.Screen name="index" options={options('Home', House)} />
      <Tabs.Screen name="plans" options={options('Plans', CalendarDays)} />
      <Tabs.Screen name="track" options={options('Track', CirclePlay)} />
      <Tabs.Screen name="insights" options={options('Insights', ChartLine)} />
      <Tabs.Screen name="profile" options={options('Profile', User)} />
    </Tabs>
  );
}
