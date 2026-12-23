import { defineConfig } from 'vitest/config';

// Each folder below has its own vitest.config.ts and becomes one test project.
export default defineConfig({
  test: {
    projects: ['packages/*', 'apps/*'],
  },
});
