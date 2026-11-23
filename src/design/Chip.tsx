import { Pressable } from 'react-native';

import { Text } from './Text';
import { makeStyles } from './theme';
import { radii, spacing, touchTarget } from './tokens';

export type ChipProps = {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  /** Overrides the spoken name when the label alone is ambiguous (e.g. "Primary: Chest"). */
  accessibilityLabel?: string;
};

export function Chip({ label, selected = false, onPress, accessibilityLabel }: ChipProps) {
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected }}
      onPress={onPress}
      disabled={!onPress}
      // The visible pill is compact; hitSlop keeps the touch area at the 48dp minimum.
      hitSlop={(touchTarget - 36) / 2}
      style={[styles.chip, selected && styles.selected]}
    >
      <Text variant="label" color={selected ? 'onAccent' : 'textPrimary'}>
        {label}
      </Text>
    </Pressable>
  );
}

const useStyles = makeStyles((c) => ({
  chip: {
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: c.controlBorder,
    backgroundColor: c.surfaceRaised,
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  selected: { backgroundColor: c.accent, borderColor: c.accent },
}));
