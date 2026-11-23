import { Tabs } from 'expo-router';
import { BottomTabBar } from 'expo-router/tabs';
import {
  CalendarDays,
  ChartLine,
  CirclePlay,
  House,
  User,
  type LucideIcon,
} from 'lucide-react-native';
import { useWindowDimensions, View, type ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TAB_LABEL_MAX_SCALE, tabBarHeight, Text, typography, useColors } from '@/design';
import { ActiveSessionBar } from '@/features/sessions';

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

/** Static tab options; colours, height and insets are set below. */
export const tabScreenOptions = {
  headerShown: false,
  // On Android the keyboard would otherwise push the tab bar up over form fields.
  tabBarHideOnKeyboard: true,
} as const;

export default function TabsLayout() {
  const { fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const colors = useColors();

  return (
    <Tabs
      // The session bar sits directly above the tab bar on every tab while a session runs.
      tabBar={(props) => (
        <View>
          <ActiveSessionBar />
          <BottomTabBar {...props} />
        </View>
      )}
      screenOptions={{
        ...tabScreenOptions,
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
