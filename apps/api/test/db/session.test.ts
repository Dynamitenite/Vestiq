import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { sessions, userStoreAssignments, users } from '../../src/db/schema.js';
import { SessionService } from '../../src/modules/iam/session.service.js';
import { createShop, createTestDatabase } from './test-database.js';

let test: Awaited<ReturnType<typeof createTestDatabase>>;
let shop: Awaited<ReturnType<typeof createShop>>;
let service: SessionService;
let user: { id: string; retailerId: string };

beforeAll(async () => {
  test = await createTestDatabase();
  service = new SessionService(test.db, { SESSION_SECRET: 'a'.repeat(32) });
});

beforeEach(async () => {
  shop = await createShop(test.db);
  user = { id: shop.customerId, retailerId: shop.retailerId };
});

afterAll(async () => {
  await test?.close();
});

const rowsOf = (userId: string) =>
  test.db.select().from(sessions).where(eq(sessions.userId, userId));

describe('SessionService', () => {
  it('finds the user behind a token', async () => {
    const token = await service.create(user);
    expect(await service.find(token)).toEqual({
      id: shop.customerId,
      retailerId: shop.retailerId,
      email: 'asha@example.com',
      name: 'Asha',
      phone: null,
      role: 'CUSTOMER',
      storeIds: [],
    });
  });

  it('stores only a hash of the token, and ends the session after 7 days', async () => {
    const token = await service.create(user);
    const [row] = await rowsOf(user.id);
    expect(JSON.stringify(row)).not.toContain(token);
    const days = (row!.expiresAt.getTime() - row!.createdAt.getTime()) / 86_400_000;
    expect(days).toBeCloseTo(7, 3);
  });

  it('does not accept an unknown token, or the stored hash itself', async () => {
    await service.create(user);
    const [row] = await rowsOf(user.id);
    expect(await service.find('unknown')).toBeUndefined();
    expect(await service.find(row!.tokenHash)).toBeUndefined();
  });

  it('does not accept a token made with another secret', async () => {
    const other = new SessionService(test.db, { SESSION_SECRET: 'b'.repeat(32) });
    expect(await service.find(await other.create(user))).toBeUndefined();
  });

  it('does not accept an expired session', async () => {
    const token = await service.create(user);
    await test.db
      .update(sessions)
      .set({ expiresAt: sql`now() - interval '1 second'` })
      .where(eq(sessions.userId, user.id));
    expect(await service.find(token)).toBeUndefined();
  });

  it('stops working at once when the user is disabled', async () => {
    const token = await service.create(user);
    await test.db.update(users).set({ isActive: false }).where(eq(users.id, user.id));
    expect(await service.find(token)).toBeUndefined();
  });

  it('revokes one session and leaves the other device signed in', async () => {
    const [phone, laptop] = [await service.create(user), await service.create(user)];
    await service.revoke(phone);
    expect(await service.find(phone)).toBeUndefined();
    expect(await service.find(laptop)).toMatchObject({ id: user.id });
  });

  it('revokes every session of one user, and of nobody else', async () => {
    const [phone, laptop] = [await service.create(user), await service.create(user)];
    // At the same retailer, so only the user id can tell the two apart.
    const [other] = await test.db
      .insert(users)
      .values({
        retailerId: user.retailerId,
        email: 'ravi@example.com',
        passwordHash: 'not-a-real-hash',
        name: 'Ravi',
        role: 'CUSTOMER',
      })
      .returning();
    const otherToken = await service.create(other!);

    await test.db.transaction((tx) => service.revokeAll(tx, user));

    expect(await service.find(phone)).toBeUndefined();
    expect(await service.find(laptop)).toBeUndefined();
    expect(await service.find(otherToken)).toMatchObject({ id: other!.id });
  });

  it('keeps the sessions if the transaction around revokeAll fails', async () => {
    const token = await service.create(user);
    const failing = test.db.transaction(async (tx) => {
      await service.revokeAll(tx, user);
      throw new Error('something later failed');
    });
    await expect(failing).rejects.toThrow('something later failed');
    expect(await service.find(token)).toMatchObject({ id: user.id });
  });

  it('lists the stores the user is assigned to', async () => {
    await test.db.insert(userStoreAssignments).values({
      retailerId: shop.retailerId,
      userId: shop.customerId,
      storeId: shop.storeId,
    });
    const found = await service.find(await service.create(user));
    expect(found!.storeIds).toEqual([shop.storeId]);
  });

  it('keeps retailers apart when the same email exists in both', async () => {
    const shopB = await createShop(test.db);
    const tokenB = await service.create({ id: shopB.customerId, retailerId: shopB.retailerId });
    expect(await service.find(tokenB)).toMatchObject({
      id: shopB.customerId,
      retailerId: shopB.retailerId,
      email: 'asha@example.com',
    });
  });
});
