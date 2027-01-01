import { Controller, Get, Module, Param, Post } from '@nestjs/common';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { loadEnv, type UserRole } from '@vestiq/shared';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  assertStoreAccess,
  CurrentUser,
  Public,
  RequirePermission,
  type SessionUser,
} from '../../src/common/auth.js';
import { buildApp } from '../../src/create-app.js';
import { DatabaseModule } from '../../src/db/database.module.js';
import { users, userStoreAssignments } from '../../src/db/schema.js';
import { EnvModule } from '../../src/env.module.js';
import { IamModule } from '../../src/modules/iam/iam.module.js';
import { hashPassword } from '../../src/modules/iam/password.js';
import { SessionService } from '../../src/modules/iam/session.service.js';
import { createShop, createTestDatabase } from './test-database.js';

@Controller('test')
class TestController {
  @Get('unmarked')
  unmarked() {
    return { ok: true };
  }

  @Public()
  @Post('public')
  open() {
    return { ok: true };
  }

  @RequirePermission('stock.adjust')
  @Get('stores/:id')
  store(@CurrentUser() user: SessionUser, @Param('id') id: string) {
    assertStoreAccess(user, id);
    return { ok: true };
  }
}

let test: Awaited<ReturnType<typeof createTestDatabase>>;
let shop: Awaited<ReturnType<typeof createShop>>;
let app: NestFastifyApplication;
let cookie: string;

beforeAll(async () => {
  test = await createTestDatabase();
  shop = await createShop(test.db);
  const env = loadEnv({
    DATABASE_URL: test.url,
    SESSION_SECRET: 'x'.repeat(32),
    DEFAULT_RETAILER_ID: shop.retailerId,
    WEB_ORIGIN: 'https://shop.example.com',
  });

  @Module({
    imports: [EnvModule.register(env), DatabaseModule.register(env), IamModule],
    controllers: [TestController],
  })
  class TestModule {}

  app = await buildApp(TestModule, 'fatal');
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
  await test.db.update(users).set({ passwordHash: await hashPassword('Correct horse 1') });
});

beforeEach(async () => {
  await setRole('CUSTOMER');
  const user = { id: shop.customerId, retailerId: shop.retailerId };
  cookie = `vestiq_session=${await app.get(SessionService).create(user)}`;
});

afterAll(async () => {
  await app?.close();
  await test?.close();
});

const setRole = (role: UserRole) =>
  test.db.update(users).set({ role }).where(eq(users.id, shop.customerId));
const get = (path: string) => request(app.getHttpServer()).get(`/api/v1/${path}`);
const post = (path: string) => request(app.getHttpServer()).post(`/api/v1/${path}`);

describe('AuthGuard', () => {
  it('needs a signed-in user when nobody thought about it', async () => {
    const none = await get('test/unmarked');
    expect(none.status).toBe(401);
    expect(none.body.error.code).toBe('UNAUTHENTICATED');
    expect((await get('test/unmarked').set('Cookie', 'vestiq_session=fake')).status).toBe(401);
    expect((await get('test/unmarked').set('Cookie', cookie)).status).toBe(200);
  });

  it('lets everyone use a public route', async () => {
    expect((await post('test/public')).status).toBe(201);
  });

  it('checks the permission, and notices a new role at once', async () => {
    const path = `test/stores/${shop.storeId}`;
    const asCustomer = await get(path).set('Cookie', cookie);
    expect(asCustomer.status).toBe(403);
    expect(asCustomer.body.error.code).toBe('FORBIDDEN');
    await setRole('ADMIN');
    expect((await get(path).set('Cookie', cookie)).status).toBe(200);
  });

  it('lets a manager act only at an assigned store', async () => {
    const path = `test/stores/${shop.storeId}`;
    await setRole('STORE_MANAGER');
    expect((await get(path).set('Cookie', cookie)).status).toBe(403);
    await test.db.insert(userStoreAssignments).values({
      retailerId: shop.retailerId,
      userId: shop.customerId,
      storeId: shop.storeId,
    });
    expect((await get(path).set('Cookie', cookie)).status).toBe(200);
  });
});

describe('GET /me', () => {
  it('returns the signed-in user, without the retailer or the password hash', async () => {
    const res = await get('me').set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      id: shop.customerId,
      email: 'asha@example.com',
      name: 'Asha',
      phone: null,
      role: 'CUSTOMER',
      storeIds: expect.any(Array),
    });
  });

  it('answers 401 when nobody is signed in', async () => {
    expect((await get('me')).status).toBe(401);
  });
});

describe('OriginGuard', () => {
  it.each([
    ['our own site', 'https://shop.example.com', 201],
    ['another site', 'https://evil.example.com', 403],
    ['a hidden origin', 'null', 403],
  ])('a change from %s', async (_name, origin, status) => {
    expect((await post('test/public').set('Origin', origin)).status).toBe(status);
  });

  it('does not stop reading', async () => {
    const res = await get('test/unmarked')
      .set('Cookie', cookie)
      .set('Origin', 'https://evil.example.com');
    expect(res.status).toBe(200);
  });
});

describe('login limit', () => {
  const login = (address: string, password: string) =>
    post('auth/login')
      .set('X-Forwarded-For', address) // the web app sends the visitor's address like this
      .send({ email: 'asha@example.com', password });

  it('blocks an address after 10 wrong passwords, but not the real user elsewhere', async () => {
    const wrong = await Promise.all(Array.from({ length: 15 }, () => login('10.0.0.1', 'wrong')));
    const statuses = wrong.map((res) => res.status).sort();
    expect(statuses).toEqual([...Array(10).fill(401), ...Array(5).fill(429)]);

    const blocked = await login('10.0.0.1', 'Correct horse 1');
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('RATE_LIMITED');
    expect((await login('10.0.0.2', 'Correct horse 1')).status).toBe(200);
  });

  it('does not count successful logins', async () => {
    for (let i = 0; i < 12; i++) {
      expect((await login('10.0.0.3', 'Correct horse 1')).status).toBe(200);
    }
  });
});
