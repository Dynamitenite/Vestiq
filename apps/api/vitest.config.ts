import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // SWC emits the decorator metadata that Nest needs; the default transformer does not.
  plugins: [swc.vite()],
  test: {
    name: 'api',
    include: ['test/*.test.ts'], // test/db has its own config, because it needs Docker
  },
});
