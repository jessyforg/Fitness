import { Tabs } from 'expo-router';
import type { ReactNode } from 'react';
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

import { radii, TAB_LABEL_MAX_SCALE, tabBarHeight, Text, typography, useColors } from '@/design';
import { ActiveSessionBar } from '@/features/sessions';

function tabIcon(Icon: LucideIcon) {
  return function TabIcon({
    color,
    size,
    focused,
  }: {
    color: ColorValue;
    size: number;
    focused: boolean;
  }) {
    return <TabIconPill focused={focused} icon={<Icon color={color} size={size} />} />;
  };
}

/** The selected tab's icon sits on a soft pill, so the current place reads at a glance. */
function TabIconPill({ focused, icon }: { focused: boolean; icon: ReactNode }) {
  const colors = useColors();
  return (
    <View
      style={{
        width: 56,
        height: 28,
        borderRadius: radii.pill,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: focused ? colors.accentSoft : 'transparent',
      }}
    >
      {icon}
    </View>
  );
}

function tabLabel(title: string) {
  return function TabLabel({ color }: { color: ColorValue }) {
    // Capped scaling keeps the longest label inside its tab at the largest font sizes. No
    // adjustsFontSizeToFit: on Android it measured "Track" narrower than it drew, clipping it.
    return (
      <Text
        variant="label"
        numberOfLines={1}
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
        tabBarActiveBackgroundColor: 'transparent',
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
