import path from 'node:path';

import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import * as repository from './catalogRepository';

const APP_DIR = path.resolve(__dirname, '../../../app');

test('a database error while saving is shown on the form, not swallowed', async () => {
  jest.spyOn(repository, 'createCustomExercise').mockRejectedValueOnce(new Error('disk full'));
  await renderRouter(APP_DIR, { initialUrl: '/library/new' });
  await fireEvent.changeText(await screen.findByLabelText('Name'), 'Landmine press');
  await fireEvent.press(screen.getByRole('button', { name: 'Primary: Shoulders' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Save exercise' }));
  expect(await screen.findByText('The exercise could not be saved: disk full')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Save exercise' })).toBeEnabled();
});
