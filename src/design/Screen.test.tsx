import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { Text } from './Text';
import { Screen } from './Screen';
import { spacing } from './tokens';

const insets = { top: 24, bottom: 30, left: 0, right: 0 };

async function renderScreen(bottomSafeArea?: boolean) {
  await render(
    <SafeAreaInsetsContext.Provider value={insets}>
      <Screen title="Page" bottomSafeArea={bottomSafeArea}>
        <Text>Body</Text>
      </Screen>
    </SafeAreaInsetsContext.Provider>,
  );
  return StyleSheet.flatten(screen.getByTestId('screen-content').props.contentContainerStyle);
}

describe('Screen', () => {
  test('pads content above the system navigation bar on full-screen pages', async () => {
    const style = await renderScreen(true);
    expect(style.paddingBottom).toBe(spacing.lg + insets.bottom);
  });

  test('leaves the bottom inset to the tab bar by default', async () => {
    const style = await renderScreen();
    expect(style.paddingBottom).toBe(spacing.lg);
  });
});
