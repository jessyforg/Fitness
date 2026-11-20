import path from 'node:path';

import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { tabScreenOptions } from '../../app/(tabs)/_layout';

// Absolute path from this file, not process.cwd(): on Windows the shell's drive-letter case can
// differ from Jest's rootDir, which would load a second copy of expo-router and React.
const APP_DIR = path.resolve(__dirname, '../../app');

const FAKE_STAT = /\d+\s*(sessions?|min|km|kg|lb)\b/i;

const tabs = [
  { tab: 'Plans', title: 'Beginner Full Body' },
  { tab: 'Track', title: 'Choose an activity to start.' },
  { tab: 'Insights', title: 'Nothing to analyse yet' },
  { tab: 'Profile', title: 'Your profile' },
  { tab: 'Home', title: 'Welcome to FitTrack' },
] as const;

describe('tab navigation', () => {
  test('opens on Home with its empty state', async () => {
    await renderRouter(APP_DIR, { initialUrl: '/' });
    expect(screen.getByText('Welcome to FitTrack')).toBeOnTheScreen();
  });

  test.each(tabs)('the $tab tab shows "$title" and no invented numbers', async ({ tab, title }) => {
    await renderRouter(APP_DIR, { initialUrl: tab === 'Home' ? '/plans' : '/' });
    // Tab buttons are role "button" named by their visible label (as on Android).
    await fireEvent.press(screen.getByRole('button', { name: tab }));
    expect(screen.getByText(title)).toBeOnTheScreen();
    expect(screen.queryByText(FAKE_STAT)).not.toBeOnTheScreen();
  });

  test('tab labels cap font scaling and shrink to fit instead of clipping', async () => {
    await renderRouter(APP_DIR, { initialUrl: '/' });
    const label = screen.getByText('Insights');
    expect(label.props.maxFontSizeMultiplier).toBe(1.3);
    expect(label.props.adjustsFontSizeToFit).toBe(true);
    expect(label.props.numberOfLines).toBe(1);
  });

  test('the component gallery redirects home in release builds', async () => {
    const g = globalThis as unknown as { __DEV__: boolean };
    const dev = g.__DEV__;
    g.__DEV__ = false;
    try {
      await renderRouter(APP_DIR, { initialUrl: '/dev/gallery' });
      expect(screen.getByText('Welcome to FitTrack')).toBeOnTheScreen();
      expect(screen.queryByText('Component gallery')).not.toBeOnTheScreen();
    } finally {
      g.__DEV__ = dev;
    }
  });

  test('the tab bar hides while the keyboard is open', async () => {
    // Checked through the layout's exported options to keep the test independent of keyboard events.
    expect(tabScreenOptions.tabBarHideOnKeyboard).toBe(true);
  });

  test('the component gallery route renders', async () => {
    await renderRouter(APP_DIR, { initialUrl: '/dev/gallery' });
    expect(screen.getByText('Component gallery')).toBeOnTheScreen();
  });
});
