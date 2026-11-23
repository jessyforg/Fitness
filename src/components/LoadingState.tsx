import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { spacing, useColors, Text } from '@/design';

export type LoadingStateProps = { label?: string };

export function LoadingState({ label = 'Loading…' }: LoadingStateProps) {
  const colors = useColors();
  return (
    <View style={styles.container} accessibilityRole="progressbar" accessibilityLabel={label}>
      <ActivityIndicator color={colors.accent} size="large" />
      <Text color="textSecondary">{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xxl,
  },
});
