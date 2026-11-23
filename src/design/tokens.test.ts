import { contrastRatio } from '@/lib/contrast';

import { resolveScheme } from './theme';
import { palettes, plateTokens, touchTarget } from './tokens';

describe.each(['dark', 'light'] as const)('%s palette', (scheme) => {
  const c = palettes[scheme];
  const surfaces = {
    bg: c.bg,
    surface: c.surface,
    surfaceRaised: c.surfaceRaised,
    doneSurface: c.doneSurface,
    accentSoft: c.accentSoft,
  };

  describe.each(Object.entries(surfaces))('text on %s', (_name, bg) => {
    test('primary and secondary text meet 4.5:1', () => {
      expect(contrastRatio(c.textPrimary, bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(c.textSecondary, bg)).toBeGreaterThanOrEqual(4.5);
    });

    // Muted text is used for small captions, so it needs the full 4.5:1 too.
    test.each(['textMuted', 'danger', 'accent', 'success', 'warning', 'info'] as const)(
      '%s text meets 4.5:1',
      (token) => {
        expect(contrastRatio(c[token], bg)).toBeGreaterThanOrEqual(4.5);
      },
    );

    test('control borders meet 3:1 (inputs, chips, steppers)', () => {
      expect(contrastRatio(c.controlBorder, bg)).toBeGreaterThanOrEqual(3);
    });
  });

  test.each(plateTokens)('%s graphics meet 3:1 on cards and raised surfaces', (token) => {
    expect(contrastRatio(c[token], c.surface)).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(c[token], c.surfaceRaised)).toBeGreaterThanOrEqual(3);
  });

  test('text on accent meets 4.5:1', () => {
    expect(contrastRatio(c.onAccent, c.accent)).toBeGreaterThanOrEqual(4.5);
  });

  test('text on the danger button meets 4.5:1', () => {
    expect(contrastRatio(c.onAccent, c.danger)).toBeGreaterThanOrEqual(4.5);
  });

  test('both palettes define the same tokens', () => {
    expect(Object.keys(c).sort()).toEqual(Object.keys(palettes.dark).sort());
  });
});

test('touch target is at least 48dp', () => {
  expect(touchTarget).toBeGreaterThanOrEqual(48);
});

describe('resolveScheme', () => {
  test('an explicit choice wins over the phone setting', () => {
    expect(resolveScheme('light', 'dark')).toBe('light');
    expect(resolveScheme('dark', 'light')).toBe('dark');
  });
  test('system follows the phone, and defaults to dark when unknown', () => {
    expect(resolveScheme('system', 'light')).toBe('light');
    expect(resolveScheme('system', 'dark')).toBe('dark');
    expect(resolveScheme('system', null)).toBe('dark');
    expect(resolveScheme('system', 'unspecified')).toBe('dark');
  });
});
