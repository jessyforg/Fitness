import path from 'node:path';

import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { createTestDb } from '@/db/testing/createTestDb';
import type { NodeDb } from '@/db/testing/nodeDriver';

import { getSessionDetail } from './sessionDetailRepository';
import { getActiveSession, startSession } from './sessionRepository';

const APP_DIR = path.resolve(__dirname, '../../../app');
type TestGlobal = { __fittrackTestDb?: NodeDb };
const testGlobal = globalThis as TestGlobal;
afterEach(() => {
  delete testGlobal.__fittrackTestDb;
});

async function sharedDb() {
  const db = await createTestDb();
  testGlobal.__fittrackTestDb = db;
  return db;
}

describe('sports results', () => {
  test('a result can be added, recorded as 0, and appears in the summary', async () => {
    const db = await sharedDb();
    const session = await startSession(db, {
      activityTypeId: 'builtin:activity:football',
      now: Date.now(),
    });
    await renderRouter(APP_DIR, { initialUrl: `/session/${session.id}` });
    await fireEvent.press(await screen.findByRole('button', { name: 'Add result: Goals' }));
    await fireEvent.changeText(await screen.findByLabelText('Goals'), '0');
    expect((await getSessionDetail(db, session.id))?.metrics).toEqual([
      expect.objectContaining({ key: 'goals', value: 0 }),
    ]);
    await fireEvent.press(screen.getByRole('button', { name: 'Finish' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Finish session' }));
    expect(await screen.findByText('Saved to your history')).toBeOnTheScreen();
    expect(screen.getByText('Goals')).toBeOnTheScreen();
  });

  test('clearing a result removes it', async () => {
    const db = await sharedDb();
    const session = await startSession(db, {
      activityTypeId: 'builtin:activity:tennis',
      now: Date.now(),
    });
    await renderRouter(APP_DIR, { initialUrl: `/session/${session.id}` });
    await fireEvent.press(await screen.findByRole('button', { name: 'Add result: Sets won' }));
    await fireEvent.changeText(await screen.findByLabelText('Sets won'), '2');
    await fireEvent.changeText(screen.getByLabelText('Sets won'), '');
    expect((await getSessionDetail(db, session.id))?.metrics).toEqual([]);
  });
});

describe('custom activities', () => {
  async function openForm() {
    await renderRouter(APP_DIR, { initialUrl: '/track' });
    await fireEvent.press(await screen.findByRole('button', { name: 'Add an activity' }));
    await screen.findByLabelText('Name');
  }

  test('a new activity is saved and started straight away', async () => {
    const db = await sharedDb();
    await openForm();
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Padel');
    await fireEvent.press(screen.getByRole('button', { name: 'Category: Sports and other' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save and start' }));
    expect(await screen.findByRole('header', { name: 'Padel' })).toBeOnTheScreen();
    expect(await getActiveSession(db)).toMatchObject({ title: 'Padel' });
  });

  test('blank and duplicate names are explained', async () => {
    await sharedDb();
    await openForm();
    await fireEvent.press(screen.getByRole('button', { name: 'Save and start' }));
    expect(await screen.findByText('Enter a name')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Name'), ' running ');
    await fireEvent.press(screen.getByRole('button', { name: 'Save and start' }));
    expect(await screen.findByText('An activity with this name already exists')).toBeOnTheScreen();
  });
});
