import { Logger } from '@nestjs/common';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { loadEnv } from '@vestiq/shared';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/create-app.js';
import { users } from '../../src/db/schema.js';
import { PasswordResetService } from '../../src/modules/iam/password-reset.service.js';
import { hashPassword } from '../../src/modules/iam/password.js';
import {
  NotificationChannel,
  type NotificationMessage,
} from '../../src/modules/notifications/notification-channel.js';
import { createShop, createTestDatabase } from './test-database.js';

const EMAIL = 'asha@example.com'; // the customer from createShop
const OLD_PASSWORD = 'the-old-password-1';
const NEW_PASSWORD = 'the-new-password-2';

let test: Awaited<ReturnType<typeof createTestDatabase>>;
let shop: Awaited<ReturnType<typeof createShop>>;
let app: NestFastifyApplication;
let resets: PasswordResetService;
let sent: NotificationMessage[];
let address: string;
let tests = 0;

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
  resets = app.get(PasswordResetService);
});

beforeEach(async () => {
  address = `203.0.113.${++tests}`; // a new visitor for every test, so the limits start at zero
  sent = [];
  vi.spyOn(app.get(NotificationChannel, { strict: false }), 'send').mockImplementation(
    async (message) => void sent.push(message),
  );
  const passwordHash = await hashPassword(OLD_PASSWORD);
  await test.db
    .update(users)
    .set({ passwordHash, isActive: true })
    .where(eq(users.id, shop.customerId));
});

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(async () => {
  await app?.close();
  await test?.close();
});

const post = (path: string, body: object, from = address) =>
  request(app.getHttpServer())
    .post(`/api/v1/auth/${path}`)
    .set('X-Forwarded-For', from) // the web app sends the visitor's address like this
    .send(body);
const forgot = (email: string, from?: string) => post('password/forgot', { email }, from);
const login = async (password: string) => (await post('login', { email: EMAIL, password })).status;

/** Asks for a link and waits for it, because it is sent after the answer. */
async function newToken(): Promise<string> {
  expect((await forgot(EMAIL)).status).toBe(204);
  await vi.waitFor(() => expect(sent).toHaveLength(1));
  return new URL(sent[0]!.text.split(' ').at(-1)!).searchParams.get('token')!;
}

describe('POST /auth/password/forgot', () => {
  it('gives the same answer for a known, an unknown and a disabled account', async () => {
    const request = vi.spyOn(resets, 'request');
    const known = await forgot(EMAIL);
    await vi.waitFor(() => expect(sent).toHaveLength(1));
    const unknown = await forgot('nobody@example.com');
    await test.db.update(users).set({ isActive: false }).where(eq(users.id, shop.customerId));
    const disabled = await forgot(EMAIL);

    for (const res of [known, unknown, disabled]) {
      expect(res.status).toBe(204);
      expect(res.text).toBe('');
      expect(Object.keys(res.headers)).toEqual(Object.keys(known.headers));
    }
    await Promise.all(request.mock.results.map(({ value }) => value));
    expect(sent).toHaveLength(1); // only the known one
  });

  it('answers before the work is finished', async () => {
    vi.spyOn(resets, 'request').mockReturnValue(new Promise(() => {}));
    expect((await forgot(EMAIL)).status).toBe(204);
  });

  it('hides a failure from the visitor, but logs it', async () => {
    const log = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    vi.spyOn(resets, 'request').mockRejectedValue(new Error('the email service is down'));
    expect((await forgot(EMAIL)).status).toBe(204);
    expect(log).toHaveBeenCalledWith(expect.stringContaining('the email service is down'));
  });

  it('refuses a text that is not an email', async () => {
    const res = await forgot('asha');
    expect(res.status).toBe(400);
    expect(res.body.error.details.fields).toEqual({ email: 'Enter a valid email address' });
  });

  it('answers 429 after 5 requests for one email, known or not, but not for another', async () => {
    for (const email of [EMAIL, 'nobody@example.com']) {
      for (let i = 0; i < 5; i++) expect((await forgot(email)).status).toBe(204);
      expect((await forgot(email)).status).toBe(429);
    }
    expect((await forgot('somebody@example.com')).status).toBe(204);
    expect((await forgot(EMAIL, '198.51.100.1')).status).toBe(204);
  });

  it('answers 429 after 30 requests from one address', async () => {
    const answers = await Promise.all(
      Array.from({ length: 30 }, (_, i) => forgot(`nobody-${i}@example.com`)),
    );
    expect(answers.map(({ status }) => status)).toEqual(Array(30).fill(204));
    expect((await forgot('one-more@example.com')).status).toBe(429);
  });
});

describe('POST /auth/password/reset', () => {
  const body = (token: string) => ({
    token,
    password: NEW_PASSWORD,
    confirmPassword: NEW_PASSWORD,
  });

  it('lets the user sign in with the new password only, and works once', async () => {
    const token = await newToken();
    const res = await post('password/reset', body(token));
    expect(res.status).toBe(204);
    expect(res.get('Set-Cookie')).toBeUndefined();
    expect(await login(NEW_PASSWORD)).toBe(200);
    expect(await login(OLD_PASSWORD)).toBe(401);

    const again = await post('password/reset', body(token));
    expect(again.status).toBe(400);
    expect(again.body.error.message).toBe('This reset link has expired or was already used');
  });

  it('refuses the link of an account that was disabled after it was sent', async () => {
    const token = await newToken();
    await test.db.update(users).set({ isActive: false }).where(eq(users.id, shop.customerId));
    expect((await post('password/reset', body(token))).status).toBe(400);
    await test.db.update(users).set({ isActive: true }).where(eq(users.id, shop.customerId));
    expect(await login(OLD_PASSWORD)).toBe(200);
  });

  it('names different passwords, and leaves the link unused', async () => {
    const token = await newToken();
    const res = await post('password/reset', { ...body(token), confirmPassword: 'different' });
    expect(res.status).toBe(400);
    expect(res.body.error.details.fields).toEqual({
      confirmPassword: 'The passwords do not match',
    });
    expect((await post('password/reset', body(token))).status).toBe(204);
  });

  it('answers 429 after 30 tries from one address, but not to others', async () => {
    const answers = await Promise.all(
      Array.from({ length: 30 }, () => post('password/reset', body('wrong'))),
    );
    expect(answers.map(({ status }) => status)).toEqual(Array(30).fill(400));
    expect((await post('password/reset', body('wrong'))).status).toBe(429);
    expect((await post('password/reset', body('wrong'), '198.51.100.2')).status).toBe(400);
  });
});
