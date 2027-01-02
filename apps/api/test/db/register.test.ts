import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { loadEnv } from '@vestiq/shared';
import { and, eq } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/create-app.js';
import { sessions, users } from '../../src/db/schema.js';
import { AuthService } from '../../src/modules/iam/auth.service.js';
import { createShop, createTestDatabase } from './test-database.js';

const PASSWORD = 'Correct horse 1';

let test: Awaited<ReturnType<typeof createTestDatabase>>;
let shop: Awaited<ReturnType<typeof createShop>>;
let app: NestFastifyApplication;
let auth: AuthService;

beforeAll(async () => {
  test = await createTestDatabase();
  shop = await createShop(test.db);
  app = await createApp(
    loadEnv({
      LOG_LEVEL: 'fatal',
      DATABASE_URL: test.url,
      SESSION_SECRET: 'x'.repeat(32),
      DEFAULT_RETAILER_ID: shop.retailerId,
    }),
  );
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
  auth = app.get(AuthService);
});

beforeEach(async () => {
  await test.db.delete(sessions); // signing in leaves one, and it points at its user
  await test.db.delete(users).where(eq(users.email, 'ravi@example.com'));
});

afterAll(async () => {
  await app?.close();
  await test?.close();
});

const ravi = {
  name: 'Ravi',
  email: 'ravi@example.com',
  password: PASSWORD,
  confirmPassword: PASSWORD,
};
const accountsOf = (email: string) =>
  test.db
    .select()
    .from(users)
    .where(and(eq(users.retailerId, shop.retailerId), eq(users.email, email)));

const post = (path: string, body?: object, address = '203.0.113.1') =>
  request(app.getHttpServer())
    .post(`/api/v1/auth/${path}`)
    .set('X-Forwarded-For', address) // the web app sends the visitor's address like this
    .send(body);

describe('POST /auth/register', () => {
  it('creates an account that can sign in, without signing in by itself', async () => {
    const res = await post('register', ravi);
    expect(res.status).toBe(201);
    expect(res.text).toBe('');
    expect(res.get('Set-Cookie')).toBeUndefined();

    const login = await post('login', { email: ravi.email, password: PASSWORD });
    expect(login.status).toBe(200);
    expect(login.body).toEqual({ role: 'CUSTOMER' });
  });

  it('makes a customer of the default retailer, whatever else the request contains', async () => {
    const other = await createShop(test.db);
    const extra = { role: 'ADMIN', retailerId: other.retailerId, isActive: false };
    expect((await post('register', { ...ravi, ...extra })).status).toBe(201);
    expect(await accountsOf(ravi.email)).toMatchObject([{ role: 'CUSTOMER', isActive: true }]);
  });

  it('names an invalid email and different passwords, and creates no account', async () => {
    const before = await test.db.$count(users);
    const res = await post('register', { ...ravi, email: 'ravi', confirmPassword: 'different' });
    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual({
      fields: {
        email: 'Enter a valid email address',
        confirmPassword: 'The passwords do not match',
      },
    });
    expect(await test.db.$count(users)).toBe(before);
  });

  it('answers 409 for the same email in capital letters, and names the field', async () => {
    await post('register', ravi);
    const res = await post('register', { ...ravi, email: 'RAVI@example.com' });
    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({
      code: 'CONFLICT',
      details: { fields: { email: 'An account with this email already exists' } },
    });
    expect(await accountsOf(ravi.email)).toHaveLength(1);
  });

  it('answers 429 after 30 registrations from one address, but not to others', async () => {
    const busy = '203.0.113.2';
    const taken = { ...ravi, email: 'asha@example.com' };
    const first = await Promise.all(
      Array.from({ length: 30 }, () => post('register', taken, busy)),
    );
    expect(first.map(({ status }) => status)).toEqual(Array(30).fill(409));

    const blocked = await post('register', ravi, busy);
    expect(blocked.status).toBe(429);
    expect(await accountsOf(ravi.email)).toHaveLength(0);
    expect((await post('register', ravi, '203.0.113.3')).status).toBe(201);
  });
});

describe('AuthService.register', () => {
  it('creates an active customer of the default retailer, who can sign in', async () => {
    await auth.register(ravi);

    const accounts = await accountsOf(ravi.email);
    expect(accounts).toHaveLength(1);
    expect(accounts[0]).toMatchObject({ name: 'Ravi', role: 'CUSTOMER', isActive: true });
    expect(await auth.login(ravi)).toMatchObject({ role: 'CUSTOMER' });
  });

  it('stores only a hash of the password', async () => {
    await auth.register(ravi);
    const [account] = await accountsOf(ravi.email);
    expect(account!.passwordHash).toMatch(/^\$argon2id\$/);
    expect(JSON.stringify(account)).not.toContain(PASSWORD);
  });

  it('refuses an email that has an account, and leaves that account as it was', async () => {
    const before = await accountsOf('asha@example.com'); // the customer from createShop
    await expect(auth.register({ ...ravi, email: 'asha@example.com' })).rejects.toMatchObject({
      code: 'CONFLICT',
      details: { fields: { email: 'An account with this email already exists' } },
    });
    expect(await accountsOf('asha@example.com')).toEqual(before);
  });

  it('creates one account when the same email registers 10 times at once', async () => {
    const results = await Promise.allSettled(Array.from({ length: 10 }, () => auth.register(ravi)));

    expect(results.filter(({ status }) => status === 'fulfilled')).toHaveLength(1);
    for (const result of results) {
      if (result.status === 'rejected') expect(result.reason).toMatchObject({ code: 'CONFLICT' });
    }
    expect(await accountsOf(ravi.email)).toHaveLength(1);
  });

  it('allows an email that is only used at another retailer', async () => {
    const other = await createShop(test.db);
    await test.db.update(users).set({ email: ravi.email }).where(eq(users.id, other.customerId));
    await auth.register(ravi);
    expect(await accountsOf(ravi.email)).toHaveLength(1);
  });
});
