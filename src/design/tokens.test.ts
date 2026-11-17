import { contrastRatio } from '@/lib/contrast';

import { colors, touchTarget } from './tokens';

const surfaces = { bg: colors.bg, surface: colors.surface, surfaceRaised: colors.surfaceRaised };

describe.each(Object.entries(surfaces))('text on %s', (_name, bg) => {
  test('primary and secondary text meet 4.5:1', () => {
    expect(contrastRatio(colors.textPrimary, bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(colors.textSecondary, bg)).toBeGreaterThanOrEqual(4.5);
  });

  test('muted text meets 3:1', () => {
    expect(contrastRatio(colors.textMuted, bg)).toBeGreaterThanOrEqual(3);
  });

  test('danger and accent text meet 4.5:1', () => {
    expect(contrastRatio(colors.danger, bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(colors.accent, bg)).toBeGreaterThanOrEqual(4.5);
  });
});

test('text on accent meets 4.5:1', () => {
  expect(contrastRatio(colors.onAccent, colors.accent)).toBeGreaterThanOrEqual(4.5);
});

test('text on the danger button meets 4.5:1', () => {
  expect(contrastRatio(colors.onAccent, colors.danger)).toBeGreaterThanOrEqual(4.5);
});

test('touch target is at least 48dp', () => {
  expect(touchTarget).toBeGreaterThanOrEqual(48);
});
