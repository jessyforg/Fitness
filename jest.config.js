/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    // Lucide's "react-native" export is untransformed ESM (.mjs); use its CommonJS build in Jest.
    '^lucide-react-native$':
      '<rootDir>/node_modules/lucide-react-native/dist/cjs/lucide-react-native.js',
  },
  testPathIgnorePatterns: ['/node_modules/', '/.superpowers/'],
  // The first render in a suite lazily loads React Native modules; on a cold cache under
  // load (Windows) that alone has exceeded the 5s default.
  testTimeout: 15000,
};
