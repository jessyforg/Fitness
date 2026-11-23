import { createContext, useContext, type ReactNode } from 'react';
import { Appearance, StyleSheet, useColorScheme } from 'react-native';

import { palettes, type ColorScheme, type Palette } from './tokens';

/** What the user chose in Profile. "system" follows the phone's dark mode setting. */
export type ThemePreference = 'system' | 'light' | 'dark';

/** The scheme to draw. FitTrack is dark-first, so an unknown system setting means dark. */
export function resolveScheme(
  preference: ThemePreference,
  system: string | null | undefined,
): ColorScheme {
  if (preference === 'light' || preference === 'dark') return preference;
  return system === 'light' ? 'light' : 'dark';
}

const ThemeContext = createContext<ColorScheme | null>(null);

export function ThemeProvider({
  preference,
  children,
}: {
  preference: ThemePreference;
  children: ReactNode;
}) {
  const system = useColorScheme();
  return (
    <ThemeContext.Provider value={resolveScheme(preference, system)}>
      {children}
    </ThemeContext.Provider>
  );
}

/**
 * The active scheme. Only the provider subscribes to the phone's setting; outside a provider
 * (the database loading screen) it is read once, so thousands of Text nodes never subscribe.
 */
export function useScheme(): ColorScheme {
  return useContext(ThemeContext) ?? resolveScheme('system', Appearance.getColorScheme());
}

export function useColors(): Palette {
  return palettes[useScheme()];
}

/**
 * Styles that depend on colours. Both schemes are built once, when the module loads; the hook
 * picks the active one, so switching theme costs nothing per render.
 */
// Same constraint as StyleSheet.create, so style literals keep their narrow types.
type AnyStyles = Parameters<typeof StyleSheet.create>[0];

export function makeStyles<T extends AnyStyles>(
  factory: (c: Palette) => T & AnyStyles,
): () => Readonly<T> {
  const sheets: Record<ColorScheme, Readonly<T>> = {
    dark: StyleSheet.create(factory(palettes.dark)),
    light: StyleSheet.create(factory(palettes.light)),
  };
  return function useStyles() {
    return sheets[useScheme()];
  };
}
