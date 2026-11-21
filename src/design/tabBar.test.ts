import { TAB_LABEL_MAX_SCALE, tabBarHeight } from './tabBar';
import { typography } from './tokens';

describe('tabBarHeight', () => {
  test('is at least the platform default of 49dp at normal font size', () => {
    expect(tabBarHeight(1, 0)).toBeGreaterThanOrEqual(49);
  });

  test('grows with the system font scale', () => {
    expect(tabBarHeight(1.3, 0)).toBeGreaterThan(tabBarHeight(1, 0));
  });

  test('stops growing once labels reach their maximum scale', () => {
    expect(tabBarHeight(2, 0)).toBe(tabBarHeight(TAB_LABEL_MAX_SCALE, 0));
  });

  test('adds the bottom safe-area inset', () => {
    expect(tabBarHeight(1, 24)).toBe(tabBarHeight(1, 0) + 24);
  });

  test('fits the icon plus a label at maximum scale', () => {
    // 28dp icon box + the label's line height, scaled + vertical padding.
    expect(tabBarHeight(TAB_LABEL_MAX_SCALE, 0)).toBeGreaterThanOrEqual(
      28 + typography.label.lineHeight * TAB_LABEL_MAX_SCALE + 8,
    );
  });
});
