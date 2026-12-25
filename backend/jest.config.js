module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  transform: {
    // Ensures TypeScript files (and the copied club-sso.js) are transformed
    '^.+\\.[jt]sx?$': ['ts-jest', {
      tsconfig: {
        noUnusedLocals: false,
        noUnusedParameters: false,
        types: ['node', 'jest'],
      },
    }],
  },
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json', 'node'],
  testTimeout: 10000, // 10 seconds
  setupFiles: ['<rootDir>/src/tests/setup.ts'],
};
