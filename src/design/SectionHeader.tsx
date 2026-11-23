import { Pressable, View } from 'react-native';

import { Text } from './Text';
import { makeStyles } from './theme';
import { spacing, stateOpacity, touchTarget } from './tokens';

export type SectionHeaderProps = {
  title: string;
  /** A text link on the right, such as "All history". */
  action?: { label: string; onPress: () => void; accessibilityLabel?: string };
};

/** Heading of a section on a page, with an optional link to see more. */
export function SectionHeader({ title, action }: SectionHeaderProps) {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      <Text variant="title" accessibilityRole="header" style={styles.flex}>
        {title}
      </Text>
      {action ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={action.accessibilityLabel ?? action.label}
          onPress={action.onPress}
          hitSlop={spacing.sm}
          style={({ pressed }) => [styles.action, pressed && styles.pressed]}
        >
          <Text variant="label" color="accent">
            {action.label}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles(() => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.sm },
  flex: { flex: 1 },
  action: { minHeight: touchTarget - spacing.lg, justifyContent: 'center' },
  pressed: { opacity: stateOpacity.pressed },
}));
