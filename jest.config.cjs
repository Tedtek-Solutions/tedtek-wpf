module.exports = {
  testEnvironment: 'node',

  roots: ['<rootDir>/src', '<rootDir>/test'],

  testMatch: ['**/*.spec.ts'],

  transform: {
    '^.+\\.tsx?$': 'ts-jest',
  },

  setupFiles: ['reflect-metadata'],

  clearMocks: true,

  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/main.ts',
    '!src/**/*.module.ts',
  ],

  coverageDirectory: 'coverage',
};