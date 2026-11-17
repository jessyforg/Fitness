import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from './Text';
import { colors, spacing } from './tokens';

export type ScreenProps = {
  title?: string;
  scroll?: boolean;
  /**
   * Pad content above the system navigation bar. Use on full-screen (stack) pages;
   * tab pages leave it off because the tab bar already covers the bottom inset.
   */
  bottomSafeArea?: boolean;
  children: ReactNode;
};

/** Page container: safe area, theme background, keyboard avoidance, optional title. */
export function Screen({ title, scroll = true, bottomSafeArea = false, children }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const contentStyle = [
    styles.content,
    { paddingBottom: spacing.lg + (bottomSafeArea ? insets.bottom : 0) },
  ];
  const body = (
    <>
      {title ? (
        <Text variant="display" accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
      ) : null}
      {children}
    </>
  );

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safe}>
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

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  content: { flexGrow: 1, padding: spacing.lg, gap: spacing.lg },
  title: { marginBottom: spacing.xs },
});
