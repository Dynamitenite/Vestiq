import { DEMO_RETAILER_ID } from '@vestiq/shared';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { retailers, users } from '../../src/db/schema.js';
import { DEMO_PASSWORD, seedDemo } from '../../src/db/seed-demo.js';
import { verifyPassword } from '../../src/modules/iam/password.js';
import { createShop, createTestDatabase } from './test-database.js';

let test: Awaited<ReturnType<typeof createTestDatabase>>;

beforeAll(async () => {
  test = await createTestDatabase();
  await seedDemo(test.db);
});

afterAll(async () => {
  await test?.close();
});

const demoUsers = () =>
  test.db.select().from(users).where(eq(users.retailerId, DEMO_RETAILER_ID)).orderBy(users.email);

it('creates one user per role who can sign in with the demo password', async () => {
  const found = await demoUsers();
  expect(found.map(({ email, role }) => [email, role])).toEqual([
    ['admin@vestiq.test', 'ADMIN'],
    ['customer@vestiq.test', 'CUSTOMER'],
    ['manager@vestiq.test', 'STORE_MANAGER'],
    ['staff@vestiq.test', 'STORE_STAFF'],
  ]);
  for (const user of found) {
    expect(await verifyPassword(DEMO_PASSWORD, user.passwordHash)).toBe(true);
  }
});

it('can run again: resets the demo users, adds no copies and leaves others alone', async () => {
  const shop = await createShop(test.db);
  const before = await demoUsers();
  await test.db
    .update(users)
    .set({ role: 'CUSTOMER', isActive: false, passwordHash: 'changed', phone: '+919876543210' })
    .where(eq(users.email, 'admin@vestiq.test'));

  await seedDemo(test.db);

  const after = await demoUsers();
  expect(after.map(({ id }) => id)).toEqual(before.map(({ id }) => id));
  expect(after[0]).toMatchObject({ role: 'ADMIN', isActive: true, phone: null });
  expect(await verifyPassword(DEMO_PASSWORD, after[0]!.passwordHash)).toBe(true);
  expect(await test.db.select().from(retailers)).toHaveLength(2);
  const [other] = await test.db.select().from(users).where(eq(users.id, shop.customerId));
  expect(other!.passwordHash).toBe('not-a-real-hash');
});
