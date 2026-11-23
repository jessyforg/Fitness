import { DarkTheme, DefaultTheme, type Theme } from 'expo-router';

import { useColors, useScheme } from './theme';
import { fonts, palettes, type ColorScheme } from './tokens';

/** Header and background options shared by every stack (session, library, routine…). */
export function useStackScreenOptions() {
  const colors = useColors();
  return {
    headerShown: true,
    headerStyle: { backgroundColor: colors.bg },
    headerTintColor: colors.textPrimary,
    headerShadowVisible: false,
    headerTitleStyle: { fontFamily: fonts.condensedBold, fontSize: 20 },
    contentStyle: { backgroundColor: colors.bg },
  } as const;
}

function navigationTheme(scheme: ColorScheme): Theme {
  const colors = palettes[scheme];
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  return {
    ...base,
    dark: scheme === 'dark',
    colors: {
      ...base.colors,
      primary: colors.accent,
      background: colors.bg,
      card: colors.surface,
      text: colors.textPrimary,
      border: colors.border,
      notification: colors.danger,
    },
  };
}

/**
 * Built once per scheme: a theme object that kept changing identity would re-render every
 * navigator each time the root re-renders.
 */
const navigationThemes: Record<ColorScheme, Theme> = {
  dark: navigationTheme('dark'),
  light: navigationTheme('light'),
};

/** React Navigation's theme from ours, so headers, transitions and tab bars match. */
export function useNavigationTheme(): Theme {
  return navigationThemes[useScheme()];
}
