/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  setupFiles: ['<rootDir>/tests/setupEnv.ts'],
  collectCoverageFrom: ['src/**/*.ts', '!src/server.ts', '!src/db/migrate.ts', '!src/db/seed.ts'],
  coverageReporters: ['text', 'text-summary', 'html'],
};
