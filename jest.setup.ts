// Registers React Native Testing Library's Jest matchers (toBeOnTheScreen, toBeDisabled, ...).
import '@testing-library/react-native/matchers';

// expo-crypto's native module is unavailable in Jest; Node's randomUUID is equivalent.
jest.mock('expo-crypto', () => ({
  ...jest.requireActual('expo-crypto'),
  randomUUID: () => require('node:crypto').randomUUID(),
}));

// The device database (expo-sqlite) is native. In tests the app gets an empty in-memory
// node:sqlite database instead, which DatabaseProvider migrates exactly as on a first launch.
jest.mock('@/db/expoDriver', () => ({
  openExpoDb: async () => require('@/db/testing/nodeDriver').openNodeDb(),
}));

jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
