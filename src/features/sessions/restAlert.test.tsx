// Screen tests that open /session/[id] directly; kept in their own file (see routineWeights).
import path from 'node:path';

import * as Notifications from 'expo-notifications';
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { createTestDb } from '@/db/testing/createTestDb';
import type { NodeDb } from '@/db/testing/nodeDriver';
import { getSettings, setSetting } from '@/features/profile/settingsRepository';

import { addSessionExercise } from './sessionDetailRepository';
import { startSession } from './sessionRepository';

const APP_DIR = path.resolve(__dirname, '../../../app');
const WEIGHTS = 'builtin:activity:weight-training';
const BENCH = 'builtin:exercise:barbell-bench-press';
const schedule = Notifications.scheduleNotificationAsync as jest.Mock;
const cancel = Notifications.cancelScheduledNotificationAsync as jest.Mock;

type TestGlobal = { __fittrackTestDb?: NodeDb };
const testGlobal = globalThis as TestGlobal;
afterEach(() => {
  delete testGlobal.__fittrackTestDb;
  jest.clearAllMocks();
});

async function benchSession(alert: boolean) {
  const db = await createTestDb();
  testGlobal.__fittrackTestDb = db;
  if (alert) await setSetting(db, 'restAlert', true);
  const session = await startSession(db, { activityTypeId: WEIGHTS, now: Date.now() });
  await addSessionExercise(db, session.id, BENCH);
  await renderRouter(APP_DIR, { initialUrl: `/session/${session.id}` });
  return db;
}

test('with the alert on, a rest schedules one notification for when it ends; skip cancels it', async () => {
  await benchSession(true);
  await fireEvent.press(
    await screen.findByRole('checkbox', { name: 'Barbell bench press set 1 done' }),
  );
  await waitFor(() => expect(schedule).toHaveBeenCalledTimes(1));
  const [request] = schedule.mock.calls[0]!;
  expect(request.trigger).toMatchObject({ type: 'timeInterval', channelId: 'rest-timer' });
  expect(request.trigger.seconds).toBeGreaterThanOrEqual(89);
  expect(request.trigger.seconds).toBeLessThanOrEqual(90);

  await fireEvent.press(await screen.findByRole('button', { name: 'Skip rest' }));
  await waitFor(() => expect(cancel).toHaveBeenCalledTimes(1));
  expect(schedule).toHaveBeenCalledTimes(1);
});

test('with the alert off, nothing is scheduled', async () => {
  await benchSession(false);
  await fireEvent.press(
    await screen.findByRole('checkbox', { name: 'Barbell bench press set 1 done' }),
  );
  expect(await screen.findByTestId('rest-banner')).toBeOnTheScreen();
  expect(schedule).not.toHaveBeenCalled();
});

test('Profile turns the alert on after asking for permission, and says when it is refused', async () => {
  const db = await createTestDb();
  testGlobal.__fittrackTestDb = db;
  await renderRouter(APP_DIR, { initialUrl: '/profile' });
  await fireEvent.press(await screen.findByRole('button', { name: 'Rest alert: On' }));
  await waitFor(async () => expect((await getSettings(db)).restAlert).toBe(true));

  await fireEvent.press(screen.getByRole('button', { name: 'Rest alert: Off' }));
  await waitFor(async () => expect((await getSettings(db)).restAlert).toBe(false));
  (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValueOnce({
    granted: false,
    canAskAgain: false,
  });
  await fireEvent.press(screen.getByRole('button', { name: 'Rest alert: On' }));
  expect(await screen.findByText(/Notifications are turned off for FitTrack/)).toBeOnTheScreen();
  expect((await getSettings(db)).restAlert).toBe(false);
});
