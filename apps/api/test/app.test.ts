import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { loadEnv } from '@vestiq/shared';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/create-app.js';

let app: NestFastifyApplication;

beforeAll(async () => {
  app = await createApp(
    loadEnv({
      NODE_ENV: 'test',
      LOG_LEVEL: 'fatal',
      DATABASE_URL: 'postgres://u:p@127.0.0.1:1/unused', // nothing listens on port 1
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

  it('answers 503 on /ready when the database is unreachable, without details', async () => {
    const res = await request(app.getHttpServer()).get('/ready');
    expect(res.status).toBe(503);
    expect(res.body).toEqual({ status: 'unavailable' });
  });

  it('serves /api/v1/version with the commit', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/version');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ version: '0.0.0', commit: 'abc123' });
  });

  it('lists the routes at /api/docs, with the rules for their input', async () => {
    expect((await request(app.getHttpServer()).get('/api/docs')).status).toBe(200);
    const res = await request(app.getHttpServer()).get('/api/docs/json');
    expect(res.status).toBe(200);
    expect(Object.keys(res.body.paths)).toEqual(
      expect.arrayContaining([
        '/api/v1/auth/login',
        '/api/v1/auth/logout',
        '/api/v1/auth/register',
        '/api/v1/auth/password/forgot',
        '/api/v1/auth/password/reset',
        '/api/v1/me',
        '/api/v1/stores',
      ]),
    );
    const { schema } =
      res.body.paths['/api/v1/auth/login'].post.requestBody.content['application/json'];
    expect(schema).toMatchObject({
      required: ['email', 'password'],
      properties: { email: { type: 'string' }, password: { type: 'string', maxLength: 200 } },
    });
    const register =
      res.body.paths['/api/v1/auth/register'].post.requestBody.content['application/json'];
    expect(register.schema.required).toEqual(['name', 'email', 'password', 'confirmPassword']);
    const profile = res.body.paths['/api/v1/me'].patch.requestBody.content['application/json'];
    expect(profile.schema.required).toEqual(['name', 'phone']);
    const store = res.body.paths['/api/v1/stores'].post.requestBody.content['application/json'];
    expect(store.schema.properties.type.enum).toEqual(['STORE', 'WAREHOUSE']);
  });

  it('does not put health under the prefix', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health');
    expect(res.status).toBe(404);
  });
});
