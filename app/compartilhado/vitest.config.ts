import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { name: 'compartilhado', environment: 'node', include: ['src/**/*.test.ts'] },
});
