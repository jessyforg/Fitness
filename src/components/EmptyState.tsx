import type { LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';

import {
  Button,
  iconSize,
  makeStyles,
  touchTarget,
  radii,
  spacing,
  useColors,
  Text,
} from '@/design';

export type EmptyStateProps = {
  icon: LucideIcon;
  title: string;
  message: string;
  action?: { label: string; onPress: () => void };
};

export function EmptyState({ icon: Icon, title, message, action }: EmptyStateProps) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <View style={styles.container}>
      <View style={styles.iconWrap}>
        <Icon size={iconSize.xl} color={colors.accent} />
      </View>
      <Text variant="title" style={styles.center}>
        {title}
      </Text>
      <Text color="textSecondary" style={styles.center}>
        {message}
      </Text>
      {action ? <Button label={action.label} onPress={action.onPress} /> : null}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.lg,
  },
  iconWrap: {
    width: touchTarget + spacing.lg,
    height: touchTarget + spacing.lg,
    borderRadius: radii.pill,
    backgroundColor: c.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { textAlign: 'center' },
}));
