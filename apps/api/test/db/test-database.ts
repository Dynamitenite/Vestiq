import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { expect, inject } from 'vitest';
import { createDatabase, type Database } from '../../src/db/database.module.js';
import {
  categories,
  products,
  retailers,
  sizeScales,
  stores,
  users,
  variants,
} from '../../src/db/schema.js';

/** Runs one statement on the server itself, outside any test database. */
export async function runAsAdmin(statement: string) {
  const url = new URL(inject('postgresUrl'));
  url.pathname = '/postgres';
  const client = new pg.Client({ connectionString: url.href });
  await client.connect();
  try {
    await client.query(statement);
  } finally {
    await client.end();
  }
}

/**
 * A fresh database for one test file, so files cannot affect each other.
 * History tables cannot be emptied, which is why we copy a database instead of cleaning one.
 */
export async function createTestDatabase({ migrated = true } = {}) {
  const name = `test_${randomUUID().replaceAll('-', '')}`;
  await runAsAdmin(`create database ${name}${migrated ? ' template template_storeflow' : ''}`);
  const url = new URL(inject('postgresUrl'));
  url.pathname = `/${name}`;
  const db = createDatabase(url.href);
  return { name, url: url.href, db, close: () => db.$client.end() };
}

/** One retailer with a customer, a store and a product variant: the minimum most tests need. */
export async function createShop(db: Database) {
  const [retailer] = await db.insert(retailers).values({ name: 'Test retailer' }).returning();
  const retailerId = retailer!.id;
  const [customer] = await db
    .insert(users)
    .values({
      retailerId,
      email: 'asha@example.com',
      passwordHash: 'not-a-real-hash',
      name: 'Asha',
      role: 'CUSTOMER',
    })
    .returning();
  const [store] = await db
    .insert(stores)
    .values({
      retailerId,
      name: 'Indiranagar',
      code: 'IND',
      type: 'STORE',
      address: '100 Feet Road',
      pincode: '560038',
      lat: 12.97,
      lng: 77.64,
    })
    .returning();
  const [category] = await db.insert(categories).values({ retailerId, name: 'Shirts' }).returning();
  const [sizeScale] = await db
    .insert(sizeScales)
    .values({ retailerId, name: 'APPAREL_ALPHA', sizes: ['S', 'M', 'L'] })
    .returning();
  const [product] = await db
    .insert(products)
    .values({
      retailerId,
      styleCode: 'SHIRT123',
      name: 'Oxford Shirt',
      brand: 'Acme',
      gender: 'MEN',
      categoryId: category!.id,
      sizeScaleId: sizeScale!.id,
      mrpMinor: 129900,
    })
    .returning();
  const [variant] = await db
    .insert(variants)
    .values({
      retailerId,
      productId: product!.id,
      sku: 'SHIRT123-BLU-M',
      size: 'M',
      sizeRank: 2,
      colour: 'Blue',
      colourHex: '#0000FF',
      priceMinor: 99900,
    })
    .returning();
  return {
    retailerId,
    customerId: customer!.id,
    storeId: store!.id,
    variantId: variant!.id,
  };
}

/** Passes only if Postgres itself refused the write, and for the expected reason. */
export async function expectRejected(
  write: PromiseLike<unknown>,
  reason: { constraint: string } | { message: string },
) {
  const error = await Promise.resolve(write).then(
    () => undefined,
    (e: Error) => e,
  );
  expect(error, 'the database accepted a write it should reject').toBeDefined();
  // Drizzle wraps the Postgres error in its own.
  expect(error!.cause ?? error).toMatchObject(reason);
}
