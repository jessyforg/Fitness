import path from 'node:path';

import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

// Absolute path from this file, not process.cwd(): on Windows the shell's drive-letter case can
// differ from Jest's rootDir, which would load a second copy of expo-router and React.
const APP_DIR = path.resolve(__dirname, '../../app');

const FAKE_STAT = /\d+\s*(sessions?|min|km|kg|lb)\b/i;

const tabs = [
  { tab: 'Plans', title: 'No plans yet' },
  { tab: 'Track', title: 'Ready when you are' },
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
    // React Navigation exposes tab buttons as role "button", labelled "<Title>, tab, N of 5".
    await fireEvent.press(screen.getByRole('button', { name: new RegExp(`^${tab}, tab`) }));
    expect(screen.getByText(title)).toBeOnTheScreen();
    expect(screen.queryByText(FAKE_STAT)).not.toBeOnTheScreen();
  });

  test('the component gallery route renders', async () => {
    await renderRouter(APP_DIR, { initialUrl: '/dev/gallery' });
    expect(screen.getByText('Component gallery')).toBeOnTheScreen();
  });
});
