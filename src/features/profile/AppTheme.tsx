import { ThemeProvider as NavigationThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';

import { ThemeProvider, useNavigationTheme, useScheme } from '@/design';

import { useSettings } from './settingsRepository';

/** Applies the theme chosen in Profile (System, Light or Dark) to the app and its navigators. */
export function AppTheme({ children }: { children: ReactNode }) {
  const { theme } = useSettings();
  return (
    <ThemeProvider preference={theme}>
      <NavigationTheme>{children}</NavigationTheme>
    </ThemeProvider>
  );
}

function NavigationTheme({ children }: { children: ReactNode }) {
  const navigationTheme = useNavigationTheme();
  const scheme = useScheme();
  return (
    <NavigationThemeProvider value={navigationTheme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      {children}
    </NavigationThemeProvider>
  );
}
