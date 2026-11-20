import path from 'node:path';

import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { createTestDb } from '@/db/testing/createTestDb';
import type { NodeDb } from '@/db/testing/nodeDriver';

import { addSessionExercise, getSessionDetail } from './sessionDetailRepository';
import { startSession } from './sessionRepository';

const APP_DIR = path.resolve(__dirname, '../../../app');
type TestGlobal = { __fittrackTestDb?: NodeDb };
const testGlobal = globalThis as TestGlobal;
afterEach(() => {
  delete testGlobal.__fittrackTestDb;
});

async function yogaSession() {
  const db = await createTestDb();
  testGlobal.__fittrackTestDb = db;
  const session = await startSession(db, {
    activityTypeId: 'builtin:activity:yoga',
    now: Date.now(),
  });
  return { db, session };
}

describe('mobility tracker', () => {
  test('the picker opens on mobility exercises and can show all', async () => {
    const { db, session } = await yogaSession();
    await renderRouter(APP_DIR, { initialUrl: `/session/${session.id}` });
    await fireEvent.press(await screen.findByRole('button', { name: 'Add pose or exercise' }));
    await fireEvent.changeText(await screen.findByLabelText('Search exercises'), 'press');
    expect(await screen.findByText('No exercises match')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Show all exercises' }));
    expect(await screen.findByText('Barbell bench press')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Search exercises'), 'downward');
    await fireEvent.press(await screen.findByText('Downward-facing dog'));
    await fireEvent.press(screen.getByRole('button', { name: 'Add 1 exercise' }));
    expect(await screen.findByRole('header', { name: 'Downward-facing dog' })).toBeOnTheScreen();
    expect((await getSessionDetail(db, session.id))!.exercises).toHaveLength(1);
  });

  test('poses are logged as holds, with intensity and no rest timer', async () => {
    const { db, session } = await yogaSession();
    await addSessionExercise(db, session.id, 'builtin:exercise:downward-dog');
    await renderRouter(APP_DIR, { initialUrl: `/session/${session.id}` });
    await fireEvent.changeText(
      await screen.findByLabelText('Downward-facing dog set 1 hold in seconds'),
      '45',
    );
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Downward-facing dog set 1 done' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Intensity 3 of 10' }));
    expect(screen.queryByText(/^Rest /)).not.toBeOnTheScreen();
    const detail = await getSessionDetail(db, session.id);
    expect(detail?.exercises[0]?.sets[0]).toMatchObject({ holdS: 45 });
    expect(detail?.intensity).toBe(3);
  });
});
