// Registers React Native Testing Library's Jest matchers (toBeOnTheScreen, toBeDisabled, ...).
import '@testing-library/react-native/matchers';

jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
