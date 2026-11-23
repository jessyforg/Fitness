/**
 * App settings kept as key/value text rows in `app_settings`. Parsing is forgiving: a missing
 * or unreadable value falls back to its default, so a bad row can never stop the app.
 */

export type ThemePreference = 'system' | 'light' | 'dark';

export type AppSettings = {
  theme: ThemePreference;
};

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'system',
};

export type SettingKey = keyof AppSettings;

const THEMES: readonly ThemePreference[] = ['system', 'light', 'dark'];

export function parseSettings(rows: { key: string; value: string }[]): AppSettings {
  const raw = new Map(rows.map((r) => [r.key, r.value]));
  const theme = raw.get('theme');
  return {
    theme: THEMES.includes(theme as ThemePreference)
      ? (theme as ThemePreference)
      : DEFAULT_SETTINGS.theme,
  };
}

/** The text stored for one setting. */
export function serializeSetting<K extends SettingKey>(_key: K, value: AppSettings[K]): string {
  return String(value);
}
