import { and, eq, gte, or, sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, expectTypeOf, it } from 'vitest';
import { tenantDb, type TenantDb } from '../../src/common/tenant-db.js';
import { withTransaction } from '../../src/common/transaction.js';
import { categories, products, retailers, stockLevels } from '../../src/db/schema.js';
import { createShop, createTestDatabase } from './test-database.js';

let test: Awaited<ReturnType<typeof createTestDatabase>>;
let shopA: Awaited<ReturnType<typeof createShop>>;
let shopB: typeof shopA;
let asA: TenantDb;
let asB: TenantDb;

beforeAll(async () => {
  test = await createTestDatabase();
});

// createShop gives each retailer one category called "Shirts".
beforeEach(async () => {
  shopA = await createShop(test.db);
  shopB = await createShop(test.db);
  asA = tenantDb(test.db, shopA.retailerId);
  asB = tenantDb(test.db, shopB.retailerId);
});

afterAll(async () => {
  await test?.close();
});

const names = async (as: TenantDb) => (await as.select(categories)).map((row) => row.name).sort();
const shirtsOf = async (as: TenantDb) => (await as.select(categories))[0]!;

describe('tenantDb', () => {
  it('reads only its own rows, even when asked for the id of another retailer', async () => {
    const shirtsB = await shirtsOf(asB);
    expect(await asA.select(categories)).toMatchObject([{ retailerId: shopA.retailerId }]);
    expect(await asA.select(categories, eq(categories.id, shirtsB.id))).toEqual([]);
  });

  it('adds its own retailer to new rows, one or many', async () => {
    await asA.insert(categories, { name: 'Jeans' });
    await asA.insert(categories, [{ name: 'Dresses' }, { name: 'Shoes' }]);
    expect(await names(asA)).toEqual(['Dresses', 'Jeans', 'Shirts', 'Shoes']);
    expect(await names(asB)).toEqual(['Shirts']);
  });

  it('cannot change or delete rows of another retailer', async () => {
    const isShirtsB = eq(categories.id, (await shirtsOf(asB)).id);
    expect(await asA.update(categories, { name: 'Stolen' }, isShirtsB).returning()).toEqual([]);
    expect(await asA.delete(categories, isShirtsB).returning()).toEqual([]);
    expect(await names(asB)).toEqual(['Shirts']);
    // The same calls work for the owner.
    expect(await asB.update(categories, { name: 'Tops' }, isShirtsB).returning()).toHaveLength(1);
  });

  it.each([
    ['or()', or(eq(categories.name, 'x'), eq(categories.name, 'Shirts'))!],
    ['raw SQL', sql`${categories.name} = 'x' or true`],
  ])('is not fooled by an "or" written with %s', async (_case, condition) => {
    expect(await asA.select(categories, condition)).toHaveLength(1);
    expect(await asA.update(categories, { name: 'Mine' }, condition).returning()).toHaveLength(1);
    expect(await names(asB)).toEqual(['Shirts']);
  });

  it('ignores a retailer that gets past the type check', async () => {
    const sneaky = (name: string) =>
      ({ name, retailerId: shopB.retailerId }) as unknown as { name: string };
    await asA.insert(categories, sneaky('Hats'));
    await asA.update(categories, sneaky('Caps'), eq(categories.name, 'Shirts'));
    expect(await names(asA)).toEqual(['Caps', 'Hats']);
    expect(await names(asB)).toEqual(['Shirts']);
  });

  it('protects joins through where()', async () => {
    const rows = await test.db
      .select({ category: categories.name, product: products.name, owner: products.retailerId })
      .from(products)
      .innerJoin(categories, eq(categories.id, products.categoryId))
      .where(asA.where(products, eq(categories.name, 'Shirts')));
    expect(rows).toEqual([
      { category: 'Shirts', product: 'Oxford Shirt', owner: shopA.retailerId },
    ]);
  });

  it('supports the conditional update that reserves stock, inside a transaction', async () => {
    const { variantId, storeId } = shopA;
    await asA.insert(stockLevels, { variantId, storeId, onHand: 5, reserved: 0 });
    const reserve = (as: 'A' | 'B', quantity: number) =>
      withTransaction(test.db, (tx) =>
        tenantDb(tx, as === 'A' ? shopA.retailerId : shopB.retailerId)
          .update(
            stockLevels,
            { reserved: sql`${stockLevels.reserved} + ${quantity}` },
            and(
              eq(stockLevels.variantId, variantId),
              eq(stockLevels.storeId, storeId),
              gte(sql`${stockLevels.onHand} - ${stockLevels.reserved}`, quantity),
            )!,
          )
          .returning({ reserved: stockLevels.reserved }),
      );
    expect(await reserve('B', 1)).toEqual([]);
    expect(await reserve('A', 4)).toEqual([{ reserved: 4 }]);
    expect(await reserve('A', 2)).toEqual([]);
  });

  it('keeps the row types and refuses unsafe calls when compiling', () => {
    type Row = typeof categories.$inferSelect;
    expectTypeOf(asA.select(categories).limit(1).for('update')).resolves.toEqualTypeOf<Row[]>();
    expectTypeOf(
      asA.update(categories, { name: 'x' }, sql`true`).returning(),
    ).resolves.toEqualTypeOf<Row[]>();

    // Never called: only the compiler checks these lines (pnpm typecheck).
    const limited = asA.select(categories).limit(1);
    const refused = (id: string) => [
      // @ts-expect-error the retailer comes from tenantDb
      asA.insert(categories, { name: 'x', retailerId: id }),
      // @ts-expect-error the retailer cannot be changed
      asA.update(categories, { retailerId: id }, sql`true`),
      // @ts-expect-error a required column is missing
      asA.insert(categories, {}),
      // @ts-expect-error an update needs a condition
      asA.update(categories, { name: 'x' }),
      // @ts-expect-error a delete needs a condition
      asA.delete(categories),
      // @ts-expect-error a second where would replace the retailer filter
      limited.where(sql`true`),
      // @ts-expect-error could update a row of another retailer
      asA.insert(categories, { name: 'x' }).onConflictDoUpdate,
      // @ts-expect-error retailers has no retailer_id
      asA.select(retailers),
    ];
    expect(refused).toBeTypeOf('function');
  });
});
