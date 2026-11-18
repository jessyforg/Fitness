import path from 'node:path';

import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

const APP_DIR = path.resolve(__dirname, '../../../app');

test('Profile lets you choose pounds and miles', async () => {
  await renderRouter(APP_DIR, { initialUrl: '/profile' });
  const lb = await screen.findByRole('button', { name: 'Weight unit: lb' });
  expect(screen.getByRole('button', { name: 'Weight unit: kg' })).toBeSelected();
  await fireEvent.press(lb);
  expect(
    await screen.findByRole('button', { name: 'Weight unit: lb', selected: true }),
  ).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Distance unit: mi' }));
  expect(
    await screen.findByRole('button', { name: 'Distance unit: mi', selected: true }),
  ).toBeOnTheScreen();
});
