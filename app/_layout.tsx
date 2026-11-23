import { BarlowSemiCondensed_600SemiBold } from '@expo-google-fonts/barlow-semi-condensed/600SemiBold';
import { BarlowSemiCondensed_700Bold } from '@expo-google-fonts/barlow-semi-condensed/700Bold';
import { useFonts } from 'expo-font';
import { ThemeProvider as NavigationThemeProvider, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { DatabaseProvider } from '@/db';
import { fonts, useColors, useNavigationTheme, useScheme } from '@/design';
import { AppTheme } from '@/features/profile/AppTheme';

// Keep the launch screen up until the title and number fonts are ready, so text never jumps.
void SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [loaded, error] = useFonts({
    [fonts.condensedSemiBold]: BarlowSemiCondensed_600SemiBold,
    [fonts.condensedBold]: BarlowSemiCondensed_700Bold,
  });
  // A font that fails to load falls back to the system font rather than blocking the app.
  const ready = loaded || error !== null;
  // The navigators need a theme from the first render; AppTheme replaces it once the user's
  // choice has loaded from the database.
  const startupTheme = useNavigationTheme();
  const scheme = useScheme();

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  if (!ready) return null;

  return (
    <NavigationThemeProvider value={startupTheme}>
      {/* Shown before the database opens; AppTheme's own bar takes over once it has. */}
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <DatabaseProvider>
        <AppTheme>
          <RootStack />
        </AppTheme>
      </DatabaseProvider>
    </NavigationThemeProvider>
  );
}

function RootStack() {
  const colors = useColors();
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
  );
}
