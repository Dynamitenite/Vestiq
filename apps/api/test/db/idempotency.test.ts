import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { idempotent, type IdempotentRequest } from '../../src/common/idempotency.js';
import { withTransaction } from '../../src/common/transaction.js';
import { idempotencyKeys, retailers } from '../../src/db/schema.js';
import { createTestDatabase } from './test-database.js';

let test: Awaited<ReturnType<typeof createTestDatabase>>;
let call: IdempotentRequest;
let otherRetailerId: string;
let runs: number;

beforeAll(async () => {
  test = await createTestDatabase();
});

beforeEach(async () => {
  runs = 0;
  const rows = await test.db
    .insert(retailers)
    .values([{ name: 'A' }, { name: 'B' }])
    .returning();
  otherRetailerId = rows[1]!.id;
  call = {
    retailerId: rows[0]!.id,
    userId: randomUUID(),
    scope: 'transfer.dispatch',
    key: randomUUID(),
    request: { transferId: 't1', quantity: 5 },
  };
});

afterAll(async () => {
  await test?.close();
});

/** Stands in for dispatching a transfer: changes one number, so a second run would be visible. */
const dispatch = (changes: Partial<IdempotentRequest> = {}, fail = false) =>
  withTransaction(test.db, (tx) =>
    idempotent(tx, { ...call, ...changes }, async () => {
      runs++;
      await tx
        .update(retailers)
        .set({ nextOrderNumber: sql`${retailers.nextOrderNumber} + 1` })
        .where(eq(retailers.id, call.retailerId));
      await sleep(20); // lets parallel repeats arrive while this one is still working
      if (fail) throw new Error('no stock');
      return { run: runs, status: 'DISPATCHED' };
    }),
  );

const timesSaved = async () =>
  (await test.db.query.retailers.findFirst({ where: eq(retailers.id, call.retailerId) }))!
    .nextOrderNumber - 1;

const reused = { code: 'IDEMPOTENCY_KEY_REUSED', status: 422 };

describe('idempotent', () => {
  it('runs the work once for 20 parallel repeats, and gives all of them the same answer', async () => {
    const answers = await Promise.all(Array.from({ length: 20 }, () => dispatch()));
    expect(answers).toEqual(Array(20).fill({ run: 1, status: 'DISPATCHED' }));
    expect(runs).toBe(1);
    expect(await timesSaved()).toBe(1);
  });

  it.each([
    ['a different body', { request: { transferId: 't1', quantity: 6 } }],
    ['another user', { userId: randomUUID() }],
  ])('rejects the same key with %s', async (_case, changes) => {
    await dispatch();
    await expect(dispatch(changes)).rejects.toMatchObject(reused);
    expect(await timesSaved()).toBe(1);
  });

  it('lets the caller try again after a failure', async () => {
    await expect(dispatch({}, true)).rejects.toThrow('no stock');
    expect(await timesSaved()).toBe(0);
    expect(await dispatch()).toMatchObject({ status: 'DISPATCHED' });
    expect(await timesSaved()).toBe(1);
  });

  it('treats an expired key as new, and then protects it again', async () => {
    await dispatch();
    await test.db
      .update(idempotencyKeys)
      .set({ expiresAt: sql`now() - interval '1 second'` })
      .where(eq(idempotencyKeys.key, call.key));
    const request = { transferId: 't2' };
    expect(await dispatch({ request })).toMatchObject({ run: 2 });
    expect(await dispatch({ request })).toMatchObject({ run: 2 });
    await expect(dispatch()).rejects.toMatchObject(reused);
    expect(runs).toBe(2);
  });

  it('keeps keys of other retailers and other actions apart', async () => {
    await dispatch();
    await dispatch({ retailerId: otherRetailerId });
    await dispatch({ scope: 'transfer.receive' });
    expect(runs).toBe(3);
  });
});
