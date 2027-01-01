import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

/** Tests against a real Postgres in Docker. Run only these with: pnpm vitest run --project api-db */
export default defineConfig({
  plugins: [swc.vite()],
  test: {
    name: 'api-db',
    include: ['test/db/**/*.test.ts'],
    globalSetup: ['test/db/global-setup.ts'],
  },
});
