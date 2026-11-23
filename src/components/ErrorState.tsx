import { TriangleAlert } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Button, iconSize, spacing, useColors, Text } from '@/design';

export type ErrorStateProps = {
  message: string;
  onRetry?: () => void;
};

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  const colors = useColors();
  return (
    <View style={styles.container} accessibilityRole="alert">
      <TriangleAlert size={iconSize.xl} color={colors.danger} />
      <Text variant="heading" style={styles.center}>
        Something went wrong
      </Text>
      <Text color="textSecondary" style={styles.center}>
        {message}
      </Text>
      {onRetry ? <Button label="Try again" variant="secondary" onPress={onRetry} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.lg,
  },
  center: { textAlign: 'center' },
});
