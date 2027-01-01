import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { loadEnv } from '@storeflow/shared';
import request from 'supertest';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createApp } from '../../src/create-app.js';
import { createTestDatabase, runAsAdmin } from './test-database.js';

let test: Awaited<ReturnType<typeof createTestDatabase>>;
let app: NestFastifyApplication;

beforeAll(async () => {
  test = await createTestDatabase();
  app = await createApp(
    loadEnv({
      NODE_ENV: 'test',
      LOG_LEVEL: 'fatal',
      DATABASE_URL: test.url,
      SESSION_SECRET: 'x'.repeat(32),
    }),
  );
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
});

afterAll(async () => {
  await app?.close();
  await test?.close();
});

it('/ready follows the database: 200, then 503 while it is gone, then 200 again', async () => {
  const status = async (path: string) => (await request(app.getHttpServer()).get(path)).status;
  expect(await status('/ready')).toBe(200);

  // Cuts this database off without stopping the Postgres that other test files use.
  await runAsAdmin(`alter database ${test.name} allow_connections false`);
  await runAsAdmin(
    `select pg_terminate_backend(pid) from pg_stat_activity where datname = '${test.name}'`,
  );
  expect(await status('/ready')).toBe(503);
  expect(await status('/health')).toBe(200);

  await runAsAdmin(`alter database ${test.name} allow_connections true`);
  expect(await status('/ready')).toBe(200);
});
