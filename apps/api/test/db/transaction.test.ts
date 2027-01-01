import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { describeError } from '../../src/common/errors.js';
import { isRetryable, type Tx, withTransaction } from '../../src/common/transaction.js';
import { retailers } from '../../src/db/schema.js';
import { createTestDatabase } from './test-database.js';

let test: Awaited<ReturnType<typeof createTestDatabase>>;
let a: string;
let b: string;

beforeAll(async () => {
  test = await createTestDatabase();
});

beforeEach(async () => {
  const rows = await test.db
    .insert(retailers)
    .values([{ name: 'A' }, { name: 'B' }])
    .returning();
  [a, b] = rows.map((row) => row.id) as [string, string];
});

afterAll(async () => {
  await test?.close();
});

// Any number column will do; this one starts at 1.
const addOne = (tx: Tx, id: string) =>
  tx
    .update(retailers)
    .set({ nextOrderNumber: sql`${retailers.nextOrderNumber} + 1` })
    .where(eq(retailers.id, id));

const numberOf = async (id: string) =>
  (await test.db.query.retailers.findFirst({ where: eq(retailers.id, id) }))?.nextOrderNumber;

const failWith = (tx: Tx, code: string) =>
  tx.execute(sql.raw(`do $$ begin raise exception 'test' using errcode = '${code}'; end $$`));

describe('withTransaction', () => {
  it('finishes both transactions of a real deadlock, each exactly once', async () => {
    let runs = 0;
    let waiting = 0;
    let release = () => {};
    const bothHoldOneRow = new Promise<void>((resolve) => (release = resolve));

    const update = (first: string, second: string) =>
      withTransaction(test.db, async (tx) => {
        runs++;
        await addOne(tx, first);
        if (++waiting === 2) release();
        await bothHoldOneRow; // now each one needs the row that the other one holds
        await addOne(tx, second);
        return first;
      });

    expect(await Promise.all([update(a, b), update(b, a)])).toEqual([a, b]);
    expect(runs, 'Postgres should have cancelled one of them').toBe(3);
    expect([await numberOf(a), await numberOf(b)]).toEqual([3, 3]);
  });

  it.each(['40P01', '40001'])('gives up after 3 attempts of %s and saves nothing', async (code) => {
    let runs = 0;
    const error = await withTransaction(test.db, async (tx) => {
      runs++;
      await addOne(tx, a);
      await failWith(tx, code);
    }).catch((e: unknown) => e);

    expect(runs).toBe(3);
    expect(error).toMatchObject({ code: 'SERVICE_BUSY', status: 503 });
    expect(describeError(error)).toContain(`Postgres ${code}`); // the log still has the reason
    expect(await numberOf(a)).toBe(1);
  });

  it.each([
    ['an error from our own code', () => Promise.reject(new Error('no'))],
    ['another database error', (tx: Tx) => failWith(tx, '23505')],
  ])('does not repeat %s, and saves nothing', async (_case, fail) => {
    let runs = 0;
    await expect(
      withTransaction(test.db, async (tx) => {
        runs++;
        await addOne(tx, a);
        await fail(tx);
      }),
    ).rejects.toThrow();
    expect(runs).toBe(1);
    expect(await numberOf(a)).toBe(1);
  });
});

describe('isRetryable', () => {
  it('recognises a collision that comes out of a savepoint', async () => {
    const seen: boolean[] = [];
    await test.db.transaction(async (tx) => {
      for (const code of ['40P01', '23505']) {
        await tx
          .transaction((savepoint) => failWith(savepoint, code))
          .catch((error: unknown) => seen.push(isRetryable(error)));
      }
    });
    expect(seen).toEqual([true, false]);
  });
});
