import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { loadEnv, type UserRole } from '@vestiq/shared';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/create-app.js';
import { pincodes, stores, users } from '../../src/db/schema.js';
import { SessionService } from '../../src/modules/iam/session.service.js';
import { createShop, createTestDatabase } from './test-database.js';

let test: Awaited<ReturnType<typeof createTestDatabase>>;
let shop: Awaited<ReturnType<typeof createShop>>;
let app: NestFastifyApplication;
let cookie: string;

beforeAll(async () => {
  test = await createTestDatabase();
  await test.db
    .insert(pincodes)
    .values({ pincode: '641012', lat: 11.02, lng: 76.97, city: 'Coimbatore', state: 'Tamil Nadu' });
  app = await createApp(
    loadEnv({ LOG_LEVEL: 'fatal', DATABASE_URL: test.url, SESSION_SECRET: 'x'.repeat(32) }),
  );
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
});

// A new retailer for each test, with one store (code RSP). Its only user is a signed-in admin.
beforeEach(async () => {
  shop = await createShop(test.db);
  await setRole('ADMIN');
  const user = { id: shop.customerId, retailerId: shop.retailerId };
  cookie = `vestiq_session=${await app.get(SessionService).create(user)}`;
});

afterAll(async () => {
  await app?.close();
  await test?.close();
});

const setRole = (role: UserRole) =>
  test.db.update(users).set({ role }).where(eq(users.id, shop.customerId));
const getStores = () => request(app.getHttpServer()).get('/api/v1/stores').set('Cookie', cookie);
const postStore = (body?: object) =>
  request(app.getHttpServer()).post('/api/v1/stores').set('Cookie', cookie).send(body);
const countStores = () => test.db.$count(stores, eq(stores.retailerId, shop.retailerId));

const gandhipuram = {
  code: 'gdp',
  name: 'Gandhipuram',
  type: 'STORE',
  address: '5 Cross Cut Road',
  pincode: '641012',
  phone: '98765 43210',
  canShip: true,
  canPickup: true,
};

describe('POST /stores', () => {
  it('adds a store, and GET /stores shows it', async () => {
    const res = await postStore(gandhipuram);
    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      ...gandhipuram,
      id: expect.any(String),
      code: 'GDP',
      phone: '+919876543210',
      isActive: true,
    });

    const list = await getStores();
    expect(list.status).toBe(200);
    expect(list.body).toMatchObject({ items: [res.body, { code: 'RSP' }], total: 2 });
  });

  it('accepts a store without a phone, as the form sends it', async () => {
    const res = await postStore({ ...gandhipuram, phone: null });
    expect(res.status).toBe(201);
    expect(res.body.phone).toBeNull();
  });

  it('answers 409 for a code that exists, also in small letters', async () => {
    const res = await postStore({ ...gandhipuram, code: 'rsp' });
    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({
      code: 'CONFLICT',
      details: { fields: { code: 'A store with this code already exists' } },
    });
    expect(await countStores()).toBe(1);
  });

  it.each([
    ['a blank address', { address: '  ' }, { address: 'Enter an address' }],
    [
      'an unknown pincode',
      { pincode: '999999' },
      { pincode: 'This pincode is not in our list. Check the number' },
    ],
  ])('answers 400 for %s, and names the field', async (_case, change, fields) => {
    const res = await postStore({ ...gandhipuram, ...change });
    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual({ fields });
    expect(await countStores()).toBe(1);
  });

  it("adds it to the admin's own retailer, whatever else the request contains", async () => {
    const other = await createShop(test.db);
    const extra = { retailerId: other.retailerId, isActive: false };
    const res = await postStore({ ...gandhipuram, ...extra });
    expect(res.status).toBe(201);
    expect(res.body.isActive).toBe(true);
    expect(await countStores()).toBe(2);
    expect(await test.db.$count(stores, eq(stores.retailerId, other.retailerId))).toBe(1);
  });
});

describe('who may use /stores', () => {
  it.each<UserRole>(['STORE_MANAGER', 'STORE_STAFF', 'CUSTOMER'])('not %s', async (role) => {
    await setRole(role);
    expect((await getStores()).status).toBe(403);
    expect((await postStore(gandhipuram)).status).toBe(403);
    expect(await countStores()).toBe(1);
  });

  it('not someone who is not signed in', async () => {
    cookie = '';
    expect((await getStores()).status).toBe(401);
    expect((await postStore(gandhipuram)).status).toBe(401);
  });
});
