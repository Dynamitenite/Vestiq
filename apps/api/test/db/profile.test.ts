import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { loadEnv, type UserRole } from '@vestiq/shared';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/create-app.js';
import { users } from '../../src/db/schema.js';
import { SessionService } from '../../src/modules/iam/session.service.js';
import { createShop, createTestDatabase } from './test-database.js';

let test: Awaited<ReturnType<typeof createTestDatabase>>;
let shop: Awaited<ReturnType<typeof createShop>>;
let app: NestFastifyApplication;
let cookie: string;

beforeAll(async () => {
  test = await createTestDatabase();
  app = await createApp(
    loadEnv({ LOG_LEVEL: 'fatal', DATABASE_URL: test.url, SESSION_SECRET: 'x'.repeat(32) }),
  );
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
});

beforeEach(async () => {
  shop = await createShop(test.db);
  await test.db.update(users).set({ phone: '+919000000001' }).where(eq(users.id, shop.customerId));
  const user = { id: shop.customerId, retailerId: shop.retailerId };
  cookie = `vestiq_session=${await app.get(SessionService).create(user)}`;
});

afterAll(async () => {
  await app?.close();
  await test?.close();
});

const getMe = () => request(app.getHttpServer()).get('/api/v1/me').set('Cookie', cookie);
const patchMe = (body?: object) =>
  request(app.getHttpServer()).patch('/api/v1/me').set('Cookie', cookie).send(body);
const rowOf = async (id: string) =>
  (await test.db.select().from(users).where(eq(users.id, id)))[0]!;

describe('PATCH /me', () => {
  it('saves a new name and phone, and the next GET /me shows them', async () => {
    const res = await patchMe({ name: ' Asha Kumar ', phone: '98765 43210' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      id: shop.customerId,
      email: 'asha@example.com',
      name: 'Asha Kumar',
      phone: '+919876543210',
      role: 'CUSTOMER',
      storeIds: [],
    });
    expect((await getMe()).body).toEqual(res.body);
  });

  // The profile form sends null, because it cleans the values first.
  it.each(['', null])('removes the phone when it is %j', async (phone) => {
    const res = await patchMe({ name: 'Asha', phone });
    expect(res.status).toBe(200);
    expect(res.body.phone).toBeNull();
    expect((await rowOf(shop.customerId)).phone).toBeNull();
  });

  it.each([
    ['an invalid phone', { name: 'New name', phone: '12345' }, ['phone']],
    ['an empty name', { name: ' ', phone: '98765 43210' }, ['name']],
    ['a missing phone', { name: 'New name' }, ['phone']],
    ['no body', undefined, ['name', 'phone']],
  ])('changes nothing after %s, and names the wrong field', async (_name, body, fields) => {
    const before = await rowOf(shop.customerId);
    const res = await patchMe(body);
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.error.details.fields)).toEqual(fields);
    expect(await rowOf(shop.customerId)).toEqual(before);
  });

  it('changes only the signed-in user, whatever else the request contains', async () => {
    const [neighbour] = await test.db
      .insert(users)
      .values({
        retailerId: shop.retailerId,
        email: 'ravi@example.com',
        passwordHash: 'not-a-real-hash',
        name: 'Ravi',
        role: 'CUSTOMER',
      })
      .returning();
    const otherShop = await createShop(test.db);
    const others = () => Promise.all([rowOf(neighbour!.id), rowOf(otherShop.customerId)]);
    const othersBefore = await others();
    const before = await rowOf(shop.customerId);

    const res = await patchMe({
      name: 'Changed',
      phone: '98765 43210',
      id: neighbour!.id,
      retailerId: otherShop.retailerId,
      email: 'new@example.com',
      role: 'ADMIN',
      isActive: false,
    });

    expect(res.status).toBe(200);
    expect(await others()).toEqual(othersBefore);
    expect(await rowOf(shop.customerId)).toEqual({
      ...before,
      name: 'Changed',
      phone: '+919876543210',
      updatedAt: expect.any(Date),
    });
  });

  it.each<UserRole>(['ADMIN', 'STORE_MANAGER', 'STORE_STAFF'])('is not for %s', async (role) => {
    await test.db.update(users).set({ role }).where(eq(users.id, shop.customerId));
    const res = await patchMe({ name: 'Changed', phone: '' });
    expect(res.status).toBe(403);
    expect((await rowOf(shop.customerId)).name).toBe('Asha');
  });

  it('needs a signed-in user', async () => {
    cookie = '';
    expect((await patchMe({ name: 'Changed', phone: '' })).status).toBe(401);
  });
});
