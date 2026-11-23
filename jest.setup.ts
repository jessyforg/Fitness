// Registers React Native Testing Library's Jest matchers (toBeOnTheScreen, toBeDisabled, ...).
import '@testing-library/react-native/matchers';
import { configure } from '@testing-library/react-native';

// findBy*/waitFor wait up to 5 s (default 1 s). Screen tests run real SQLite and routing, and on
// a busy machine (e.g. right after a Gradle build) the default timed out on correct code.
configure({ asyncUtilTimeout: 5000 });

// expo-crypto's native module is unavailable in Jest; Node's randomUUID is equivalent.
jest.mock('expo-crypto', () => ({
  ...jest.requireActual('expo-crypto'),
  randomUUID: () => require('node:crypto').randomUUID(),
}));

// The device database (expo-sqlite) is native. In tests the app gets an empty in-memory
// node:sqlite database instead, which DatabaseProvider migrates exactly as on a first launch.
// A test can set globalThis.__fittrackTestDb to share one database across renders, which
// simulates restarting the app with the same data.
jest.mock('@/db/expoDriver', () => ({
  openExpoDb: async () =>
    (globalThis as { __fittrackTestDb?: unknown }).__fittrackTestDb ??
    require('@/db/testing/nodeDriver').openNodeDb(),
}));

// expo-keep-awake is native; tests that care mock it themselves.
jest.mock('expo-keep-awake', () => ({ useKeepAwake: () => {} }));

jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

// Fonts load natively; in tests they are ready at once (text falls back to the default font).
jest.mock('expo-font', () => ({
  ...jest.requireActual('expo-font'),
  useFonts: () => [true, null],
}));

// Local notifications are native; tests read the calls from this mock.
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(async () => null),
  getPermissionsAsync: jest.fn(async () => ({
    granted: true,
    canAskAgain: true,
    status: 'granted',
  })),
  requestPermissionsAsync: jest.fn(async () => ({
    granted: true,
    canAskAgain: true,
    status: 'granted',
  })),
  scheduleNotificationAsync: jest.fn(async () => `alert-${Math.random()}`),
  cancelScheduledNotificationAsync: jest.fn(async () => {}),
  AndroidImportance: { HIGH: 6 },
  SchedulableTriggerInputTypes: { TIME_INTERVAL: 'timeInterval' },
}));
