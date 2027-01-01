import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { loadEnv } from '@vestiq/shared';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/create-app.js';
import { sessions, users } from '../../src/db/schema.js';
import { hashPassword, verifyPassword } from '../../src/modules/iam/password.js';
import { SessionService } from '../../src/modules/iam/session.service.js';
import { createShop, createTestDatabase } from './test-database.js';

vi.mock('../../src/modules/iam/password.js', { spy: true }); // real code, but calls are counted

const EMAIL = 'asha@example.com'; // createShop gives every shop a customer with this email
const PASSWORD = 'Correct horse 1';

let test: Awaited<ReturnType<typeof createTestDatabase>>;
let shop: Awaited<ReturnType<typeof createShop>>;
let app: NestFastifyApplication;

async function startApp(NODE_ENV: string) {
  const started = await createApp(
    loadEnv({
      NODE_ENV,
      LOG_LEVEL: 'fatal',
      DATABASE_URL: test.url,
      SESSION_SECRET: 'x'.repeat(32),
      DEFAULT_RETAILER_ID: shop.retailerId,
    }),
  );
  await started.init();
  await started.getHttpAdapter().getInstance().ready();
  return started;
}

const setPassword = async (userId: string, password: string) =>
  test.db
    .update(users)
    .set({ passwordHash: await hashPassword(password), isActive: true })
    .where(eq(users.id, userId));

const post = (path: string, body?: object, server = app) =>
  request(server.getHttpServer()).post(`/api/v1/auth/${path}`).send(body);

const cookieOf = (res: request.Response) => res.get('Set-Cookie')?.[0] ?? '';
const tokenOf = (res: request.Response) => /vestiq_session=([^;]*)/.exec(cookieOf(res))?.[1] ?? '';

beforeAll(async () => {
  test = await createTestDatabase();
  shop = await createShop(test.db);
  app = await startApp('test');
});

beforeEach(async () => {
  await test.db.delete(sessions);
  await setPassword(shop.customerId, PASSWORD);
  vi.mocked(verifyPassword).mockClear();
});

afterAll(async () => {
  await app?.close();
  await test?.close();
});

describe('POST /auth/login', () => {
  it('answers with the role and a cookie that holds a working session', async () => {
    const res = await post('login', { email: EMAIL, password: PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ role: 'CUSTOMER' });
    expect(cookieOf(res)).toMatch(/; Max-Age=604800; Path=\/; HttpOnly; SameSite=Lax$/);
    expect(await app.get(SessionService).find(tokenOf(res))).toMatchObject({ id: shop.customerId });
  });

  it('ignores capital letters and spaces around the email', async () => {
    const res = await post('login', { email: ' Asha@Example.COM ', password: PASSWORD });
    expect(res.status).toBe(200);
  });

  it('gives the same answer for a wrong password, unknown email and disabled user', async () => {
    const wrong = await post('login', { email: EMAIL, password: 'wrong' });
    const unknown = await post('login', { email: 'nobody@example.com', password: PASSWORD });
    await test.db.update(users).set({ isActive: false }).where(eq(users.id, shop.customerId));
    const disabled = await post('login', { email: EMAIL, password: PASSWORD });

    for (const res of [wrong, unknown, disabled]) {
      expect(res.status).toBe(401);
      expect(res.body.error).toMatchObject({
        code: 'UNAUTHENTICATED',
        message: 'Email or password is incorrect',
        details: {},
      });
      expect(cookieOf(res)).toBe('');
    }
    expect(await test.db.select().from(sessions)).toEqual([]);
  });

  it('does the slow password check for an unknown email too', async () => {
    await post('login', { email: 'nobody@example.com', password: PASSWORD });
    expect(verifyPassword).toHaveBeenCalledExactlyOnceWith(
      PASSWORD,
      expect.stringMatching(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/),
    );
  });

  it('names each empty field, without checking any password', async () => {
    for (const body of [{ email: '', password: '' }, undefined]) {
      const res = await post('login', body);
      expect(res.status).toBe(400);
      expect(res.body.error.details).toEqual({
        fields: { email: 'Enter your email', password: 'Enter your password' },
      });
    }
    expect(verifyPassword).not.toHaveBeenCalled();
  });

  it('does not let in the user of another retailer with the same email', async () => {
    const other = await createShop(test.db);
    await setPassword(other.customerId, 'Other shop 1');
    const res = await post('login', { email: EMAIL, password: 'Other shop 1' });
    expect(res.status).toBe(401);
  });

  it('sends the cookie only over HTTPS in production', async () => {
    const production = await startApp('production');
    try {
      const res = await post('login', { email: EMAIL, password: PASSWORD }, production);
      expect(cookieOf(res)).toContain('; Secure');
    } finally {
      await production.close();
    }
  });
});

describe('POST /auth/logout', () => {
  it('ends the session and removes the cookie', async () => {
    const token = tokenOf(await post('login', { email: EMAIL, password: PASSWORD }));
    const res = await post('logout').set('Cookie', `vestiq_session=${token}`);
    expect(res.status).toBe(204);
    expect(tokenOf(res)).toBe('');
    expect(cookieOf(res)).toContain('vestiq_session=;');
    expect(await app.get(SessionService).find(token)).toBeUndefined();
  });

  it('succeeds when nobody is signed in', async () => {
    expect((await post('logout')).status).toBe(204);
  });
});
