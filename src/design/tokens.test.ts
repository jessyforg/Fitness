import { contrastRatio } from '@/lib/contrast';

import { colors, touchTarget } from './tokens';

const surfaces = {
  bg: colors.bg,
  surface: colors.surface,
  surfaceRaised: colors.surfaceRaised,
  doneSurface: colors.doneSurface,
};

describe.each(Object.entries(surfaces))('text on %s', (_name, bg) => {
  test('primary and secondary text meet 4.5:1', () => {
    expect(contrastRatio(colors.textPrimary, bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(colors.textSecondary, bg)).toBeGreaterThanOrEqual(4.5);
  });

  // Muted text is used for small captions, so it needs the full 4.5:1 too.
  test.each(['textMuted', 'danger', 'accent', 'success', 'warning', 'info'] as const)(
    '%s text meets 4.5:1',
    (token) => {
      expect(contrastRatio(colors[token], bg)).toBeGreaterThanOrEqual(4.5);
    },
  );

  test('control borders meet 3:1 (inputs, chips, steppers)', () => {
    expect(contrastRatio(colors.controlBorder, bg)).toBeGreaterThanOrEqual(3);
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
