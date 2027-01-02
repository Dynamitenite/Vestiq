import { DEMO_RETAILER_ID, storeSchema } from '@vestiq/shared';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { DEMO_STORES } from '../../src/db/demo-stores.js';
import { pincodes, retailers, stores, users } from '../../src/db/schema.js';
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

const demoStores = () =>
  test.db.select().from(stores).where(eq(stores.retailerId, DEMO_RETAILER_ID)).orderBy(stores.code);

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

it('creates five stores and a warehouse, each at the position of its pincode', async () => {
  const found = await demoStores();
  expect(found.map(({ code, type, pincode }) => [code, type, pincode])).toEqual([
    ['CWH', 'WAREHOUSE', '641021'],
    ['GDP', 'STORE', '641012'],
    ['PLM', 'STORE', '641004'],
    ['RSP', 'STORE', '641002'],
    ['SBC', 'STORE', '641011'],
    ['SGN', 'STORE', '641005'],
  ]);
  const places = await test.db.select().from(pincodes);
  expect(places).toHaveLength(15);
  for (const { pincode, lat, lng } of found) {
    expect(places).toContainEqual(expect.objectContaining({ pincode, lat, lng }));
  }
});

it('uses only store values that the Add Store form would accept', () => {
  for (const store of DEMO_STORES) {
    expect(storeSchema.parse({ ...store, phone: store.phone ?? '' })).toEqual(store);
  }
});

it('can run again: resets the demo stores, keeps added stores and existing pincodes', async () => {
  const before = await demoStores();
  const rsPuram = and(eq(stores.retailerId, DEMO_RETAILER_ID), eq(stores.code, 'RSP'));
  await test.db.update(stores).set({ name: 'Changed', isActive: false }).where(rsPuram);
  await test.db.update(pincodes).set({ lat: 11.0123 }).where(eq(pincodes.pincode, '641035'));
  const [added] = await test.db
    .insert(stores)
    .values({ ...before[0]!, id: undefined, code: 'NEW', name: 'Added by an admin' })
    .returning();

  await seedDemo(test.db);

  const after = await demoStores();
  expect(after).toHaveLength(7);
  expect(after).toContainEqual(added);
  expect(after.find(({ code }) => code === 'RSP')).toMatchObject({
    id: before.find(({ code }) => code === 'RSP')!.id,
    name: 'RS Puram',
    isActive: true,
  });
  const [place] = await test.db.select().from(pincodes).where(eq(pincodes.pincode, '641035'));
  expect(place!.lat).toBe(11.0123);
});
