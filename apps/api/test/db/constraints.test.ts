import { randomUUID } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  auditLog,
  orderEvents,
  orders,
  stockLevels,
  stockMovements,
  stores,
  userStoreAssignments,
} from '../../src/db/schema.js';
import { createShop, createTestDatabase, expectRejected } from './test-database.js';

let test: Awaited<ReturnType<typeof createTestDatabase>>;
let shop: Awaited<ReturnType<typeof createShop>>;
let otherShop: typeof shop;

beforeAll(async () => {
  test = await createTestDatabase();
  shop = await createShop(test.db);
  otherShop = await createShop(test.db);
});

afterAll(async () => {
  await test?.close();
});

const newOrder = (orderNumber: number | null, from = shop) => ({
  id: randomUUID(),
  retailerId: from.retailerId,
  customerId: from.customerId,
  orderNumber,
  channel: 'WEB' as const,
  fulfilmentType: 'PICKUP' as const,
  pickupStoreId: from.storeId,
  totalMinor: 99900,
  idempotencyKey: randomUUID(),
  requestHash: 'hash',
});

const findOrder = (id: string) => test.db.query.orders.findFirst({ where: eq(orders.id, id) });

describe('tenant isolation', () => {
  it('accepts a user and a store of the same retailer, rejects a store of another', async () => {
    const assign = (storeId: string) =>
      test.db
        .insert(userStoreAssignments)
        .values({ retailerId: shop.retailerId, userId: shop.customerId, storeId });
    await assign(shop.storeId);
    await expectRejected(assign(otherShop.storeId), {
      constraint: 'user_store_assignments_store_fk',
    });
  });
});

describe('stores', () => {
  const save = (code: string, from = shop) =>
    test.db.insert(stores).values({
      retailerId: from.retailerId,
      name: 'Gandhipuram',
      code,
      type: 'STORE',
      address: 'Cross Cut Road',
      pincode: '641012',
      lat: 11.02,
      lng: 76.97,
    });

  it('accepts the same code at two retailers, rejects it twice at one', async () => {
    await save('GDP');
    await save('GDP', otherShop);
    await expectRejected(save('GDP'), { constraint: 'stores_retailer_code_unique' });
  });

  it('rejects a code that is not in capitals', async () => {
    await expectRejected(save('gdp'), { constraint: 'stores_code_uppercase_check' });
  });
});

describe('stock_levels', () => {
  const save = (onHand: number, reserved: number) => {
    const { retailerId, variantId, storeId } = shop;
    return test.db
      .insert(stockLevels)
      .values({ retailerId, variantId, storeId, onHand, reserved })
      .onConflictDoUpdate({
        target: [stockLevels.variantId, stockLevels.storeId],
        set: { onHand, reserved },
      });
  };

  it('accepts reserving every unit', async () => {
    await save(5, 5);
  });

  it.each([
    ['negative stock', -1, 0],
    ['a negative reservation', 5, -1],
    ['reserving more than there is', 5, 6],
  ])('rejects %s', async (_case, onHand, reserved) => {
    await expectRejected(save(onHand, reserved), { constraint: 'stock_levels_quantity_check' });
  });
});

describe('history tables', () => {
  beforeAll(async () => {
    const { retailerId, variantId, storeId } = shop;
    const order = newOrder(9001);
    await test.db.insert(orders).values(order);
    await test.db.insert(orderEvents).values({ retailerId, orderId: order.id, event: 'PLACED' });
    await test.db
      .insert(auditLog)
      .values({ retailerId, action: 'price.changed', entity: 'variants', entityId: variantId });
    await test.db.insert(stockMovements).values({
      retailerId,
      variantId,
      storeId,
      type: 'OPENING',
      onHandDelta: 5,
      reservedDelta: 0,
      onHandAfter: 5,
      reservedAfter: 0,
    });
  });

  it.each(['stock_movements', 'order_events', 'audit_log'])(
    '%s accepts new rows but never changes or loses one',
    async (table) => {
      const name = sql.identifier(table);
      const read = async () => (await test.db.execute(sql`select * from ${name}`)).rows;
      const before = await read();
      expect(before).toHaveLength(1);

      for (const [action, statement] of [
        ['UPDATE', sql`update ${name} set created_at = now()`],
        ['DELETE', sql`delete from ${name}`],
        ['TRUNCATE', sql`truncate ${name}`],
      ] as const) {
        await expectRejected(test.db.execute(statement), {
          message: `${table} is append-only: ${action} is not allowed`,
        });
      }
      expect(await read()).toEqual(before);
    },
  );
});

describe('order number at COMMIT', () => {
  const rejected = { constraint: 'orders_number_at_commit' };

  it('saves an order that gets its number later in the same transaction', async () => {
    const order = newOrder(null);
    await test.db.transaction(async (tx) => {
      await tx.insert(orders).values(order);
      await tx.update(orders).set({ orderNumber: 1001 }).where(eq(orders.id, order.id));
    });
    expect((await findOrder(order.id))?.orderNumber).toBe(1001);
  });

  it('rejects an order that never gets a number, and saves nothing', async () => {
    const order = newOrder(null);
    let insertAccepted = false;
    await expectRejected(
      test.db.transaction(async (tx) => {
        await tx.insert(orders).values(order);
        insertAccepted = true;
      }),
      rejected,
    );
    expect(insertAccepted, 'the check must wait for COMMIT').toBe(true);
    expect(await findOrder(order.id)).toBeUndefined();
  });

  it('rejects removing the number of a saved order', async () => {
    const order = newOrder(1002);
    await test.db.insert(orders).values(order);
    await expectRejected(
      test.db.update(orders).set({ orderNumber: null }).where(eq(orders.id, order.id)),
      rejected,
    );
    expect((await findOrder(order.id))?.orderNumber).toBe(1002);
  });
});

describe('order idempotency key', () => {
  it('can be used once per retailer', async () => {
    const first = newOrder(2001);
    const { idempotencyKey } = first;
    await test.db.insert(orders).values(first);
    await expectRejected(test.db.insert(orders).values({ ...newOrder(2002), idempotencyKey }), {
      constraint: 'orders_retailer_idempotency_key_unique',
    });
    // Another retailer may use the same key.
    await test.db.insert(orders).values({ ...newOrder(2001, otherShop), idempotencyKey });
  });
});
