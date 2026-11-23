import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

/**
 * The rest-ends alert: a local notification scheduled for the moment a rest timer runs out, so
 * the phone buzzes even when it is locked or FitTrack is in the background. Local only; nothing
 * leaves the phone. At most one alert is ever scheduled.
 */

const CHANNEL = 'rest-timer';

// While FitTrack is open the on-screen banner already shows the rest; stay quiet there.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: false,
    shouldShowList: false,
  }),
});

let scheduled: { id: string; endsAt: number } | null = null;
let channelReady = false;

async function ensureChannel(): Promise<void> {
  if (channelReady || Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: 'Rest timer',
    // Re-exported through `export *`, which this lint rule cannot follow; tsc checks it.
    // eslint-disable-next-line import/namespace
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 300, 150, 300],
    sound: 'default',
  });
  channelReady = true;
}

/** Asks for permission to notify; true when it is (or already was) granted. */
export async function enableRestAlerts(): Promise<boolean> {
  await ensureChannel();
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}

/** Cancels the scheduled alert, if any. */
export async function cancelRestAlert(): Promise<void> {
  const previous = scheduled;
  scheduled = null;
  if (previous) await Notifications.cancelScheduledNotificationAsync(previous.id).catch(() => {});
}

/**
 * Makes the scheduled alert match the rest that is running: one ending at `endsAt` (epoch ms),
 * or none. Calling it again with the same end time changes nothing.
 */
export async function syncRestAlert(endsAt: number | null, now: number): Promise<void> {
  if (scheduled?.endsAt === endsAt) return;
  await cancelRestAlert();
  const seconds = endsAt === null ? 0 : Math.round((endsAt - now) / 1000);
  if (endsAt === null || seconds < 1) return;
  await ensureChannel();
  const id = await Notifications.scheduleNotificationAsync({
    content: { title: 'Rest is over', body: 'Time for your next set.' },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds,
      channelId: CHANNEL,
    },
  });
  scheduled = { id, endsAt };
}
