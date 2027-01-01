import { loadEnv, loadRootEnv } from '@vestiq/shared';
import { defineConfig } from 'drizzle-kit';

loadRootEnv();

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema.ts',
  out: './src/db/migrations',
  dbCredentials: { url: loadEnv().DATABASE_URL },
});
