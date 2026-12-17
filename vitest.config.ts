import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['packages/**/tests/**/*.test.ts', 'tests/**/*.test.{ts,tsx}'],
    environment: 'node',
    globals: false,
    testTimeout: 15_000,
  },
});
