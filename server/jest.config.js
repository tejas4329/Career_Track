export default {
  testEnvironment: 'node',
  transform: {},
  testMatch: ['<rootDir>/tests/integration/**/*.test.js'],
  setupFiles: ['<rootDir>/tests/jest.env.js'],
  testTimeout: 60000,
  verbose: true,
};

