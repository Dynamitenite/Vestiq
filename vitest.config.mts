import { defineConfig } from 'vitest/config';

// Each folder below has its own vitest.config.ts and becomes one test project.
// The api also has a second project for tests that need a real Postgres.
export default defineConfig({
  test: {
    projects: ['packages/*', 'apps/*', 'apps/api/vitest.db.config.ts'],
  },
});
