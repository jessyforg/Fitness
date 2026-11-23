/**
 * App settings kept as key/value text rows in `app_settings`. Parsing is forgiving: a missing
 * or unreadable value falls back to its default, so a bad row can never stop the app.
 */
import { DEFAULT_BAR, DEFAULT_PLATES } from './plates';
import type { WeightUnit } from './units';
import { WARMUP_PRESETS, type WarmupPreset } from './warmup';

export type ThemePreference = 'system' | 'light' | 'dark';

/** Bar weight and owned plates for one unit, in hundredths of that unit (see plates.ts). */
export type PlateSetup = { bar: number; plates: number[] };

export type AppSettings = {
  theme: ThemePreference;
  platesKg: PlateSetup;
  platesLb: PlateSetup;
  warmup: WarmupPreset;
  /** Vibrate and notify when a rest ends while the phone is locked or FitTrack is closed. */
  restAlert: boolean;
};

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'system',
  platesKg: { bar: DEFAULT_BAR.kg, plates: DEFAULT_PLATES.kg },
  platesLb: { bar: DEFAULT_BAR.lb, plates: DEFAULT_PLATES.lb },
  warmup: 'standard',
  restAlert: false,
};

export type SettingKey = keyof AppSettings;

const THEMES: readonly ThemePreference[] = ['system', 'light', 'dark'];

const isCount = (n: number) => Number.isInteger(n) && n > 0 && n <= 100_000_000;

/** "2000|2500,2000,1500": bar, then the plates. Anything unreadable gives the default. */
function parsePlates(text: string | undefined, fallback: PlateSetup): PlateSetup {
  if (!text) return fallback;
  const [barText, platesText = ''] = text.split('|');
  const bar = Number(barText);
  const plates = platesText === '' ? [] : platesText.split(',').map(Number);
  if (!(Number.isInteger(bar) && bar >= 0 && bar <= 100_000_000) || !plates.every(isCount)) {
    return fallback;
  }
  return { bar, plates: [...new Set(plates)].sort((a, b) => b - a) };
}

function pick<T extends string>(value: string | undefined, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

export function parseSettings(rows: { key: string; value: string }[]): AppSettings {
  const raw = new Map(rows.map((r) => [r.key, r.value]));
  return {
    theme: pick(raw.get('theme'), THEMES, DEFAULT_SETTINGS.theme),
    platesKg: parsePlates(raw.get('platesKg'), DEFAULT_SETTINGS.platesKg),
    platesLb: parsePlates(raw.get('platesLb'), DEFAULT_SETTINGS.platesLb),
    warmup: pick(
      raw.get('warmup'),
      Object.keys(WARMUP_PRESETS) as WarmupPreset[],
      DEFAULT_SETTINGS.warmup,
    ),
    restAlert: raw.has('restAlert') ? raw.get('restAlert') === 'true' : DEFAULT_SETTINGS.restAlert,
  };
}

/** The text stored for one setting. */
export function serializeSetting<K extends SettingKey>(key: K, value: AppSettings[K]): string {
  if (key === 'platesKg' || key === 'platesLb') {
    const setup = value as PlateSetup;
    return `${setup.bar}|${setup.plates.join(',')}`;
  }
  return String(value);
}

/** The plate setup for the unit the user lifts in. */
export function plateSetup(settings: AppSettings, unit: WeightUnit): PlateSetup {
  return unit === 'kg' ? settings.platesKg : settings.platesLb;
}
