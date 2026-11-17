import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { createCustomExercise, searchExercises } from '@/features/catalog/catalogRepository';

import { notifyChange } from './changes';
import { DatabaseProvider, useDb } from './DatabaseProvider';
import type { Db } from './driver';
import { createTestDb } from './testing/createTestDb';
import { useQuery } from './useQuery';

function CategoryCount() {
  const db = useDb();
  const { data } = useQuery(
    async (d) => (await d.all('SELECT id FROM activity_categories')).length,
    [],
    ['activity_categories'],
  );
  return <Text>{db && data !== undefined ? `${data} categories` : 'waiting'}</Text>;
}

describe('DatabaseProvider', () => {
  test('migrates the database, then renders the app', async () => {
    await render(
      <DatabaseProvider open={() => createTestDb()}>
        <CategoryCount />
      </DatabaseProvider>,
    );
    expect(await screen.findByText('7 categories')).toBeOnTheScreen();
  });

  test('shows an error with retry when the database cannot open', async () => {
    const open = jest
      .fn<Promise<Db>, []>()
      .mockRejectedValueOnce(new Error('disk full'))
      .mockImplementation(() => createTestDb());
    await render(
      <DatabaseProvider open={open}>
        <CategoryCount />
      </DatabaseProvider>,
    );
    expect(await screen.findByText(/disk full/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('7 categories')).toBeOnTheScreen();
    expect(open).toHaveBeenCalledTimes(2);
  });

  test('useDb outside the provider throws a clear error', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    await expect(render(<CategoryCount />)).rejects.toThrow(/DatabaseProvider/);
    jest.mocked(console.error).mockRestore();
  });
});

describe('useQuery', () => {
  function LandmineCount({ onLoad }: { onLoad: () => void }) {
    const { data } = useQuery(
      async (db) => {
        onLoad();
        return (await searchExercises(db, { query: 'landmine' })).length;
      },
      [],
      ['exercises'],
    );
    return <Text>{data === undefined ? 'loading' : `found ${data}`}</Text>;
  }

  test('re-runs when a table it reads changes, and ignores other tables', async () => {
    const db = await createTestDb();
    const onLoad = jest.fn();
    await render(
      <DatabaseProvider open={async () => db}>
        <LandmineCount onLoad={onLoad} />
      </DatabaseProvider>,
    );
    expect(await screen.findByText('found 0')).toBeOnTheScreen();
    const loadsBefore = onLoad.mock.calls.length;

    await act(async () => notifyChange(['sessions']));
    expect(onLoad).toHaveBeenCalledTimes(loadsBefore);

    await act(async () => {
      await createCustomExercise(
        db,
        {
          name: 'Landmine press',
          categoryId: 'builtin:category:strength',
          equipment: 'barbell',
          measure: 'reps_weight',
          primaryMuscles: ['shoulders'],
          secondaryMuscles: [],
        },
        1,
      );
    });
    expect(await screen.findByText('found 1')).toBeOnTheScreen();
  });

  test('exposes load errors', async () => {
    function Broken() {
      const { error } = useQuery(
        async () => {
          throw new Error('bad query');
        },
        [],
        [],
      );
      return <Text>{error ? error.message : 'ok'}</Text>;
    }
    await render(
      <DatabaseProvider open={() => createTestDb()}>
        <Broken />
      </DatabaseProvider>,
    );
    expect(await screen.findByText('bad query')).toBeOnTheScreen();
  });
});
