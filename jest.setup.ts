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
// A test can set globalThis.__galawTestDb to share one database across renders, which
// simulates restarting the app with the same data.
jest.mock('@/db/expoDriver', () => ({
  openExpoDb: async () =>
    (globalThis as { __galawTestDb?: unknown }).__galawTestDb ??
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

// Screen tests render the whole app with renderRouter. Loading the app's modules takes ~8 s
// (more on a cold transform cache under parallel load), and inside the first test it counted
// against that test's timeout, so whichever test rendered first timed out at random. Load the
// routes up front in a beforeAll with its own budget, so a test's time is its own. It must be a
// beforeAll, not top-level code here: setup runs before the test file, and loading the app then
// would bind it to the real modules before the test file's own jest.mock() calls take effect.
const ROUTE_LOAD_TIMEOUT_MS = 120_000;
const testPath = expect.getState().testPath;
if (testPath && require('node:fs').readFileSync(testPath, 'utf8').includes('renderRouter(')) {
  const fs: typeof import('node:fs') = require('node:fs');
  const path: typeof import('node:path') = require('node:path');
  const loadRoutes = (dir: string): void => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) loadRoutes(full);
      else if (/\.tsx?$/.test(entry.name)) require(full);
    }
  };
  beforeAll(() => loadRoutes(path.join(__dirname, 'app')), ROUTE_LOAD_TIMEOUT_MS);
}
