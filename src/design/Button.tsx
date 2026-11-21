import type { LucideIcon } from 'lucide-react-native';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Text } from './Text';
import {
  colors,
  iconSize,
  radii,
  spacing,
  stateOpacity,
  touchTarget,
  type ColorToken,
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

const variantStyles: Record<
  ButtonVariant,
  { background: string; border: string; text: ColorToken }
> = {
  primary: { background: colors.accent, border: colors.accent, text: 'onAccent' },
  secondary: { background: colors.surfaceRaised, border: colors.border, text: 'textPrimary' },
  ghost: { background: 'transparent', border: 'transparent', text: 'accent' },
  danger: { background: colors.danger, border: colors.danger, text: 'onAccent' },
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon: Icon,
  disabled = false,
  loading = false,
  accessibilityLabel,
}: ButtonProps) {
  const v = variantStyles[variant];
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
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radii.md,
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
