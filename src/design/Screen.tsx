import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from './Text';
import { makeStyles } from './theme';
import { spacing } from './tokens';

export type ScreenProps = {
  title?: string;
  /** One quiet line under the title (today's date on Home). */
  subtitle?: string;
  scroll?: boolean;
  /**
   * Pad content above the system navigation bar. Use on full-screen (stack) pages;
   * tab pages leave it off because the tab bar already covers the bottom inset.
   */
  bottomSafeArea?: boolean;
  children: ReactNode;
};

/** Page container: safe area, theme background, keyboard avoidance, optional title. */
export function Screen({
  title,
  subtitle,
  scroll = true,
  bottomSafeArea = false,
  children,
}: ScreenProps) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const contentStyle = [
    styles.content,
    { paddingBottom: spacing.lg + (bottomSafeArea ? insets.bottom : 0) },
  ];
  const body = (
    <>
      {title ? (
        <View style={styles.title}>
          <Text variant="display" accessibilityRole="header">
            {title}
          </Text>
          {subtitle ? <Text color="textSecondary">{subtitle}</Text> : null}
        </View>
      ) : null}
      {children}
    </>
  );

  return (
    <SafeAreaView testID="screen-root" edges={['top', 'left', 'right']} style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {scroll ? (
          <ScrollView
            testID="screen-content"
            contentContainerStyle={contentStyle}
            keyboardShouldPersistTaps="handled"
          >
            {body}
          </ScrollView>
        ) : (
          <View testID="screen-content" style={[styles.flex, contentStyle]}>
            {body}
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((c) => ({
  safe: { flex: 1, backgroundColor: c.bg },
  flex: { flex: 1 },
  content: { flexGrow: 1, padding: spacing.lg, gap: spacing.lg },
  title: { marginTop: spacing.sm, marginBottom: spacing.xs },
}));
