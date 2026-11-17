import { StyleSheet, View, type ViewProps } from 'react-native';

import { colors, radii, spacing } from './tokens';

export type CardProps = ViewProps & { padded?: boolean };

export function Card({ padded = true, style, ...rest }: CardProps) {
  return <View style={[styles.card, padded && styles.padded, style]} {...rest} />;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.lg,
  },
  padded: { padding: spacing.lg },
});
