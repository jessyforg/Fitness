import { View } from 'react-native';

import { Text } from './Text';
import { makeStyles } from './theme';
import { spacing, type ColorToken } from './tokens';

export type StatProps = {
  label: string;
  value: string;
  /** Smaller figures for dense strips (a workout's volume and sets). */
  size?: 'large' | 'small';
  color?: ColorToken;
};

/** A figure with its label underneath, read as one item ("4, Sessions this week"). */
export function Stat({ label, value, size = 'large', color = 'textPrimary' }: StatProps) {
  const styles = useStyles();
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text variant={size === 'large' ? 'stat' : 'numeric'} color={color} numberOfLines={1}>
        {value}
      </Text>
      <Text variant="caption" color="textSecondary">
        {label}
      </Text>
    </View>
  );
}

const useStyles = makeStyles(() => ({
  stat: { gap: spacing.xs / 2 },
}));
