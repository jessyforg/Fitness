import type { TextStyle } from 'react-native';

/**
 * "Iron & plates" palettes (see docs/DESIGN.md). Graphite and chalk surfaces; the colours of
 * competition weight plates mark categories, muscle groups and chart series. Contrast pairs are
 * enforced for both schemes by tokens.test.ts.
 */
const dark = {
  bg: '#16181C',
  surface: '#1F2227',
  surfaceRaised: '#292D34',
  /** Background of a completed set row. */
  doneSurface: '#1A2E23',
  /** Quiet tint behind the current or highlighted item (today, active set). */
  accentSoft: '#1E2A40',
  /** Card and divider lines: decorative, never the only sign of a control. */
  border: '#30353D',
  /** Edge of inputs, chips and stepper buttons: 3:1 on every surface (WCAG 1.4.11). */
  controlBorder: '#737B87',
  textPrimary: '#EDEBE6',
  textSecondary: '#B0B4BB',
  textMuted: '#989EA8',
  /** Main action colour: the blue 20 kg plate. */
  accent: '#7AA7FF',
  onAccent: '#0B1630',
  danger: '#FF8A80',
  warning: '#F2C94C',
  success: '#5FD08F',
  info: '#7AA7FF',
  /** Competition plate colours, for graphics (bars, dots, plates). 3:1 on surfaces. */
  plateRed: '#F26B60',
  plateBlue: '#6E9CFF',
  plateYellow: '#F2C94C',
  plateGreen: '#5FD08F',
  plateWhite: '#D8DADF',
} as const;

export type Palette = { readonly [K in keyof typeof dark]: string };

const light: Palette = {
  bg: '#F2F3F5',
  surface: '#FFFFFF',
  surfaceRaised: '#E8EAEE',
  doneSurface: '#DCF1E3',
  accentSoft: '#E1E9FB',
  border: '#D6DAE1',
  controlBorder: '#79818E',
  textPrimary: '#15181D',
  textSecondary: '#454C57',
  textMuted: '#59606C',
  accent: '#2154D1',
  onAccent: '#FFFFFF',
  danger: '#B93228',
  warning: '#835B00',
  success: '#1B7140',
  info: '#2154D1',
  plateRed: '#D6453A',
  plateBlue: '#2F63E0',
  plateYellow: '#A07800',
  plateGreen: '#1F8B52',
  plateWhite: '#7D8592',
};

export type ColorScheme = 'dark' | 'light';
export const palettes: Record<ColorScheme, Palette> = { dark, light };

/** Plate colour tokens in the order used for categorical series. */
export const plateTokens = [
  'plateBlue',
  'plateRed',
  'plateYellow',
  'plateGreen',
  'plateWhite',
] as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radii = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999,
} as const;

/** Barlow Semi Condensed (SIL OFL 1.1) for titles and numbers; body text stays the system font. */
export const fonts = {
  condensedSemiBold: 'BarlowSemiCondensed_600SemiBold',
  condensedBold: 'BarlowSemiCondensed_700Bold',
} as const;

type TypeStyle = Pick<
  TextStyle,
  'fontSize' | 'lineHeight' | 'fontWeight' | 'fontVariant' | 'letterSpacing' | 'fontFamily'
>;

/**
 * Compact type scale after Material 3 sizes (body 14, labels 12). Titles and numbers use the
 * condensed face, which carries its own weight (no fontWeight, or Android fakes a bolder one).
 * Larger system font settings still scale it.
 */
export const typography = {
  display: { fontFamily: fonts.condensedBold, fontSize: 32, lineHeight: 38, letterSpacing: -0.2 },
  title: { fontFamily: fonts.condensedBold, fontSize: 24, lineHeight: 30, letterSpacing: -0.1 },
  heading: { fontSize: 15, lineHeight: 20, fontWeight: '600', letterSpacing: -0.1 },
  body: { fontSize: 14, lineHeight: 20, fontWeight: '400' },
  label: { fontSize: 12, lineHeight: 16, fontWeight: '500', letterSpacing: 0.1 },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '400' },
  /** Dashboard figures: sessions this week, total lifted. */
  stat: {
    fontFamily: fonts.condensedSemiBold,
    fontSize: 30,
    lineHeight: 36,
    fontVariant: ['tabular-nums'],
  },
  numeric: {
    fontFamily: fonts.condensedSemiBold,
    fontSize: 24,
    lineHeight: 30,
    fontVariant: ['tabular-nums'],
  },
  timer: {
    fontFamily: fonts.condensedBold,
    fontSize: 80,
    lineHeight: 88,
    fontVariant: ['tabular-nums'],
  },
} as const satisfies Record<string, TypeStyle>;

/** Minimum size, in dp, of anything the user can press. */
export const touchTarget = 48;

/** Icon sizes: sm inline with small text, md in buttons and rows, lg for primary toggles, xl in empty states. */
export const iconSize = {
  sm: 16,
  md: 20,
  lg: 24,
  xl: 28,
} as const;

/** One look for every pressed and disabled control. */
export const stateOpacity = {
  pressed: 0.7,
  disabled: 0.4,
} as const;

export type ColorToken = keyof Palette;
export type TextVariant = keyof typeof typography;
export const colors = palettes.dark;
