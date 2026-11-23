import { Check, type LucideIcon } from 'lucide-react-native';
import { Pressable } from 'react-native';

import { makeStyles, useColors } from './theme';
import { iconSize, radii, stateOpacity, touchTarget, type ColorToken } from './tokens';

export type IconButtonProps = {
  icon: LucideIcon;
  /** Spoken name; required because there is no visible text. */
  accessibilityLabel: string;
  onPress: () => void;
  disabled?: boolean;
  /** `outlined` gives the button a visible edge, for controls that stand alone. */
  variant?: 'plain' | 'outlined';
  color?: ColorToken;
};

/** A 48dp square button with one icon. Every icon-only control in the app uses it. */
export function IconButton({
  icon: Icon,
  accessibilityLabel,
  onPress,
  disabled = false,
  variant = 'plain',
  color = 'textSecondary',
}: IconButtonProps) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        variant === 'outlined' && styles.outlined,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <Icon size={iconSize.md} color={colors[color]} />
    </Pressable>
  );
}

export type CheckButtonProps = {
  checked: boolean;
  accessibilityLabel: string;
  onPress: () => void;
};

/** The square tick used to mark a set or round as done. */
export function CheckButton({ checked, accessibilityLabel, onPress }: CheckButtonProps) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        styles.outlined,
        checked && styles.checked,
        pressed && styles.pressed,
      ]}
    >
      <Check size={iconSize.lg} color={checked ? colors.onAccent : colors.textSecondary} />
    </Pressable>
  );
}

const useStyles = makeStyles((c) => ({
  base: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlined: {
    borderWidth: 1,
    borderColor: c.controlBorder,
    backgroundColor: c.surfaceRaised,
  },
  checked: { backgroundColor: c.accent, borderColor: c.accent },
  pressed: { opacity: stateOpacity.pressed },
  disabled: { opacity: stateOpacity.disabled },
}));
