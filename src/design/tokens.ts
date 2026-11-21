import type { TextStyle } from 'react-native';

/** Dark-first colour palette. Contrast pairs are enforced by tokens.test.ts. */
export const colors = {
  bg: '#0B0D10',
  surface: '#14171C',
  surfaceRaised: '#1B1F26',
  /** Background of a completed set row. */
  doneSurface: '#13261B',
  /** Card and divider lines: decorative, never the only sign of a control. */
  border: '#262B33',
  /** Edge of inputs, chips and stepper buttons: 3:1 on every surface (WCAG 1.4.11). */
  controlBorder: '#6B7380',
  textPrimary: '#F2F4F7',
  textSecondary: '#A3ABB8',
  textMuted: '#8B93A1',
  accent: '#B8F34A',
  onAccent: '#0B0D10',
  danger: '#F87171',
  warning: '#FBBF24',
  success: '#4ADE80',
  info: '#60A5FA',
} as const;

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
  pill: 999,
} as const;

type TypeStyle = Pick<
  TextStyle,
  'fontSize' | 'lineHeight' | 'fontWeight' | 'fontVariant' | 'letterSpacing'
>;

/**
 * Compact type scale after Material 3 sizes (body 14, labels 12): denser screens, tighter
 * headlines. Larger system font settings still scale it.
 */
export const typography = {
  display: { fontSize: 28, lineHeight: 34, fontWeight: '700', letterSpacing: -0.5 },
  title: { fontSize: 20, lineHeight: 26, fontWeight: '700', letterSpacing: -0.3 },
  heading: { fontSize: 15, lineHeight: 20, fontWeight: '600', letterSpacing: -0.1 },
  body: { fontSize: 14, lineHeight: 20, fontWeight: '400' },
  label: { fontSize: 12, lineHeight: 16, fontWeight: '500', letterSpacing: 0.1 },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '400' },
  numeric: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.2,
  },
  timer: {
    fontSize: 64,
    lineHeight: 72,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    letterSpacing: -1,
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

export type ColorToken = keyof typeof colors;
export type TextVariant = keyof typeof typography;
