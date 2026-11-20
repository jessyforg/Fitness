import path from 'node:path';

import { fireEvent, renderRouter, screen, testRouter } from 'expo-router/testing-library';
import { Linking } from 'react-native';

// Absolute path: see CLAUDE.md (drive-letter case on Windows).
const APP_DIR = path.resolve(__dirname, '../../../app');

// The list renders lazily; the alphabetically first exercise shows that it has loaded.
const FIRST_EXERCISE = 'Ab wheel rollout';

async function openLibrary() {
  await renderRouter(APP_DIR, { initialUrl: '/library' });
  await screen.findByText(FIRST_EXERCISE);
}

async function search(text: string) {
  await fireEvent.changeText(screen.getByLabelText('Search exercises'), text);
}

describe('exercise library', () => {
  test('is reachable from the Track tab', async () => {
    await renderRouter(APP_DIR, { initialUrl: '/track' });
    await fireEvent.press(await screen.findByText('Exercise library'));
    expect(await screen.findByText(FIRST_EXERCISE)).toBeOnTheScreen();
  });

  test('search narrows the list by name', async () => {
    await openLibrary();
    await fireEvent.changeText(screen.getByLabelText('Search exercises'), 'bench');
    expect(await screen.findByText('Dumbbell bench press')).toBeOnTheScreen();
    expect(screen.queryByText('Barbell back squat')).not.toBeOnTheScreen();
  });

  test('a muscle filter narrows the list', async () => {
    await openLibrary();
    await fireEvent.press(screen.getByRole('button', { name: 'Triceps' }));
    expect(await screen.findByText('Assisted dip')).toBeOnTheScreen();
    expect(screen.queryByText(FIRST_EXERCISE)).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Triceps' })).toBeSelected();
  });

  test('no matches offers to clear the filters', async () => {
    await openLibrary();
    await fireEvent.changeText(screen.getByLabelText('Search exercises'), 'zzzz');
    expect(await screen.findByText('No exercises match')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Clear filters' }));
    expect(await screen.findByText(FIRST_EXERCISE)).toBeOnTheScreen();
    expect(screen.getByLabelText('Search exercises')).toHaveDisplayValue('');
  });

  test('opening an exercise shows its muscles and instructions', async () => {
    await openLibrary();
    await search('barbell bench');
    await fireEvent.press(await screen.findByText('Barbell bench press'));
    expect(await screen.findByText(/Lie on the bench with eyes under the bar/)).toBeOnTheScreen();
    expect(screen.getByText('Chest')).toBeOnTheScreen();
    expect(screen.getByText('Triceps')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Archive exercise' })).not.toBeOnTheScreen();
  });
});

describe('custom exercises', () => {
  async function openNewExercise() {
    await openLibrary();
    await fireEvent.press(screen.getByRole('button', { name: 'New exercise' }));
    await screen.findByLabelText('Name');
  }

  test('saving an empty form shows what is missing', async () => {
    await openNewExercise();
    await fireEvent.press(screen.getByRole('button', { name: 'Save exercise' }));
    expect(await screen.findByText('Enter a name')).toBeOnTheScreen();
    expect(screen.getByText('Choose at least one primary muscle')).toBeOnTheScreen();
  });

  test('a saved exercise opens, is searchable and can be archived', async () => {
    await openNewExercise();
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Zercher squat');
    await fireEvent.press(screen.getByRole('button', { name: 'Primary: Shoulders' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Secondary: Triceps' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save exercise' }));

    // Lands on the new exercise's detail page (the form was replaced, so Back returns to the list).
    expect(await screen.findByRole('button', { name: 'Archive exercise' })).toBeOnTheScreen();
    expect(screen.getByText('Zercher squat')).toBeOnTheScreen();
    await testRouter.back('/library');

    // Same app session and database: the list has picked up the new exercise.
    await fireEvent.changeText(screen.getByLabelText('Search exercises'), 'zercher');
    await fireEvent.press(await screen.findByText('Zercher squat'));
    await fireEvent.press(await screen.findByRole('button', { name: 'Archive exercise' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Archive' }));

    // Archiving returns to the list, where it no longer appears.
    expect(await screen.findByText('No exercises match')).toBeOnTheScreen();
  });

  test('choosing a muscle as primary removes it from secondary', async () => {
    await openNewExercise();
    await fireEvent.press(screen.getByRole('button', { name: 'Secondary: Chest' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Primary: Chest' }));
    expect(screen.getByRole('button', { name: 'Primary: Chest' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Secondary: Chest' })).not.toBeSelected();
  });
});

describe('exercise drawings', () => {
  test('the detail page shows three labelled movement frames and no credit text', async () => {
    await renderRouter(APP_DIR, { initialUrl: '/library/builtin:exercise:barbell-bench-press' });
    expect(await screen.findByLabelText('Barbell bench press, position 1 of 3')).toBeOnTheScreen();
    expect(screen.getByLabelText('Barbell bench press, position 2 of 3')).toBeOnTheScreen();
    expect(screen.getByLabelText('Barbell bench press, position 3 of 3')).toBeOnTheScreen();
    expect(screen.queryByText(/Bryl Lim|CC BY-SA/)).not.toBeOnTheScreen();
  });

  test('an exercise without a drawing shows no frames or credit', async () => {
    await renderRouter(APP_DIR, { initialUrl: '/library/builtin:exercise:kettlebell-thruster' });
    expect(await screen.findByText('Kettlebell thruster')).toBeOnTheScreen();
    expect(screen.queryByLabelText(/position 1 of 3/)).not.toBeOnTheScreen();
  });

  test('list thumbnails appear only for exercises with a drawing and are hidden from screen readers', async () => {
    await openLibrary();
    await search('barbell bench press');
    await screen.findByText('Barbell bench press');
    expect(screen.queryAllByTestId('exercise-thumbnail')).toHaveLength(0); // hidden from accessibility
    expect(
      screen.getAllByTestId('exercise-thumbnail', { includeHiddenElements: true }),
    ).toHaveLength(1);

    await search('kettlebell thruster');
    await screen.findByText('Kettlebell thruster');
    expect(
      screen.queryAllByTestId('exercise-thumbnail', { includeHiddenElements: true }),
    ).toHaveLength(0);
  });
});

describe('drawing credit', () => {
  test('the library ends with one line crediting the drawings, which opens the licence', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await openLibrary();
    await search('zercher'); // no results: the credit is only shown with the list
    await search('barbell bench press');
    const credit = await screen.findByRole('link', {
      name: 'Exercise drawings: Bryl Lim, after Everkinetic, resized, CC BY-SA 4.0',
    });
    expect(credit).toHaveStyle({ minHeight: 48 });
    await fireEvent.press(credit);
    expect(openURL).toHaveBeenCalledWith('https://creativecommons.org/licenses/by-sa/4.0/');
    await fireEvent.press(screen.getByRole('link', { name: 'Exercise drawings source' }));
    expect(openURL).toHaveBeenLastCalledWith(
      'https://github.com/bryllim/workout-guide/tree/aac599224bb9780305239607ef98540b7e0ce389',
    );
    openURL.mockRestore();
  });

  test('Profile no longer has an About and credits row', async () => {
    await renderRouter(APP_DIR, { initialUrl: '/profile' });
    expect(await screen.findByText('Body measurements')).toBeOnTheScreen();
    expect(screen.queryByText('About and credits')).not.toBeOnTheScreen();
  });
});
