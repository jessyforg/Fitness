import type { LucideIcon } from 'lucide-react-native';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Text } from './Text';
import { useColors } from './theme';
import {
  iconSize,
  radii,
  spacing,
  stateOpacity,
  touchTarget,
  type ColorToken,
  type Palette,
} from './tokens';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: LucideIcon;
  disabled?: boolean;
  loading?: boolean;
  /** Spoken name when the visible label needs context (e.g. "Add set to Bench press"). */
  accessibilityLabel?: string;
};

function variantStyle(
  variant: ButtonVariant,
  c: Palette,
): { background: string; border: string; text: ColorToken } {
  switch (variant) {
    case 'primary':
      return { background: c.accent, border: c.accent, text: 'onAccent' };
    case 'secondary':
      return { background: c.surfaceRaised, border: c.controlBorder, text: 'textPrimary' };
    case 'ghost':
      return { background: 'transparent', border: 'transparent', text: 'accent' };
    case 'danger':
      return { background: c.danger, border: c.danger, text: 'onAccent' };
  }
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon: Icon,
  disabled = false,
  loading = false,
  accessibilityLabel,
}: ButtonProps) {
  const colors = useColors();
  const v = variantStyle(variant, colors);
  const inactive = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        { backgroundColor: v.background, borderColor: v.border },
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.content}>
        {loading ? (
          <ActivityIndicator color={colors[v.text]} />
        ) : (
          Icon && <Icon size={iconSize.md} color={colors[v.text]} />
        )}
        <Text variant="heading" color={v.text} style={styles.label}>
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: touchTarget,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    // Buttons are pills and cards are rounded rectangles, so actions never read as content.
    borderRadius: radii.pill,
    borderWidth: 1,
    justifyContent: 'center',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  // Lets long labels wrap within the button instead of overflowing beside an icon.
  label: { flexShrink: 1, textAlign: 'center' },
  disabled: { opacity: stateOpacity.disabled },
  pressed: { opacity: stateOpacity.pressed },
});
