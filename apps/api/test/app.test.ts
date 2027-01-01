import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { loadEnv } from '@storeflow/shared';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/create-app.js';

let app: NestFastifyApplication;

beforeAll(async () => {
  app = await createApp(
    loadEnv({
      NODE_ENV: 'test',
      DATABASE_URL: 'postgres://u:p@localhost:5432/unused',
      SESSION_SECRET: 'x'.repeat(32),
      GIT_SHA: 'abc123',
    }),
  );
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
});

afterAll(async () => {
  await app?.close();
});

describe('api skeleton', () => {
  it('serves /health at the root', async () => {
    const res = await request(app.getHttpServer()).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('serves /api/v1/version with the commit', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/version');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ version: '0.0.0', commit: 'abc123' });
  });

  it('does not put health under the prefix', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health');
    expect(res.status).toBe(404);
  });
});
