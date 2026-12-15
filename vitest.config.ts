import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: ['app/compartilhado', 'app/servidor', 'app/interface'],
  },
});
