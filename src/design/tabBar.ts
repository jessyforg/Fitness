import { typography } from './tokens';

/** Largest system font multiplier applied to tab labels; beyond this they stop growing. */
export const TAB_LABEL_MAX_SCALE = 1.3;

const ICON_BOX = 28;
const VERTICAL_PADDING = 10;

/**
 * Tab bar height that fits the icon and one label line at the user's font scale.
 * The library default is a fixed 49dp, which clips labels at large Android font sizes.
 */
export function tabBarHeight(fontScale: number, bottomInset: number): number {
  const scale = Math.min(Math.max(fontScale, 1), TAB_LABEL_MAX_SCALE);
  const content = ICON_BOX + typography.label.lineHeight * scale + VERTICAL_PADDING;
  return Math.max(49, Math.ceil(content)) + bottomInset;
}
