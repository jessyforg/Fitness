import path from 'node:path';

import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { Linking } from 'react-native';

const APP_DIR = path.resolve(__dirname, '../../../app');

describe('About and credits', () => {
  test('is reachable from Profile and credits the illustrations', async () => {
    await renderRouter(APP_DIR, { initialUrl: '/profile' });
    await fireEvent.press(await screen.findByText('About and credits'));
    expect(await screen.findByText(/Bryl Lim/)).toBeOnTheScreen();
    expect(screen.getByText(/adapted from artwork by Everkinetic/)).toBeOnTheScreen();
    expect(screen.getByText(/Resized to 256/)).toBeOnTheScreen();
    expect(screen.getByText(/stays on this device/)).toBeOnTheScreen();
    expect(screen.getByText(/also licensed under CC BY-SA 4.0/)).toBeOnTheScreen();
  });

  test('licence and source links open in the browser', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await renderRouter(APP_DIR, { initialUrl: '/about' });
    await fireEvent.press(await screen.findByRole('link', { name: 'CC BY-SA 4.0 licence' }));
    expect(openURL).toHaveBeenCalledWith('https://creativecommons.org/licenses/by-sa/4.0/');
    await fireEvent.press(screen.getByRole('link', { name: 'workout-guide on GitHub' }));
    expect(openURL).toHaveBeenCalledWith(
      'https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389',
    );
    openURL.mockRestore();
  });

  test('the exercise page credit opens this screen', async () => {
    await renderRouter(APP_DIR, { initialUrl: '/library/builtin:exercise:barbell-bench-press' });
    await fireEvent.press(await screen.findByRole('button', { name: /Illustration credits/ }));
    expect(await screen.findByText(/Resized to 256/)).toBeOnTheScreen();
  });
});
