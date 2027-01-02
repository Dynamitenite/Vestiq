import { and, eq, isNull } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { passwordResetTokens, users } from '../../src/db/schema.js';
import { PasswordResetService } from '../../src/modules/iam/password-reset.service.js';
import { hashToken } from '../../src/modules/iam/token.js';
import type { NotificationMessage } from '../../src/modules/notifications/notification-channel.js';
import { createShop, createTestDatabase } from './test-database.js';

const EMAIL = 'asha@example.com'; // the customer from createShop
const SESSION_SECRET = 'x'.repeat(32);

let test: Awaited<ReturnType<typeof createTestDatabase>>;
let shop: Awaited<ReturnType<typeof createShop>>;
let sent: NotificationMessage[];
let resets: PasswordResetService;

beforeAll(async () => {
  test = await createTestDatabase();
});

// A new retailer for every test, so they cannot affect each other.
beforeEach(async () => {
  shop = await createShop(test.db);
  sent = [];
  resets = new PasswordResetService(
    test.db,
    {
      DEFAULT_RETAILER_ID: shop.retailerId,
      SESSION_SECRET,
      WEB_ORIGIN: 'http://localhost:3000',
    },
    { send: async (message) => void sent.push(message) },
  );
});

afterAll(async () => {
  await test?.close();
});

const tokenIn = ({ text }: NotificationMessage) =>
  new URL(text.split(' ').at(-1)!).searchParams.get('token')!;
const rowsOf = (userId: string) =>
  test.db.select().from(passwordResetTokens).where(eq(passwordResetTokens.userId, userId));
const unusedRowsOf = (userId: string) =>
  test.db
    .select()
    .from(passwordResetTokens)
    .where(and(eq(passwordResetTokens.userId, userId), isNull(passwordResetTokens.usedAt)));

describe('PasswordResetService.request', () => {
  it('sends one link to the address of the account', async () => {
    await resets.request(EMAIL);
    expect(sent).toHaveLength(1);
    expect(sent[0]!.to).toBe(EMAIL);
    expect(sent[0]!.text).toMatch(
      /within 30 minutes .*http:\/\/localhost:3000\/reset-password\?token=[\w-]{43}$/,
    );
  });

  it('stores only a hash of the token, which expires after 30 minutes', async () => {
    await resets.request(EMAIL);
    const token = tokenIn(sent[0]!);
    const [row, ...others] = await rowsOf(shop.customerId);
    expect(others).toEqual([]);
    expect(row).toMatchObject({ tokenHash: hashToken(token, SESSION_SECRET), usedAt: null });
    expect(JSON.stringify(row)).not.toContain(token);
    const minutes = (row!.expiresAt.getTime() - row!.createdAt.getTime()) / 60_000;
    expect(minutes).toBeCloseTo(30, 3);
  });

  it('sends nothing for an unknown email, and does not fail', async () => {
    const before = await test.db.$count(passwordResetTokens);
    await resets.request('nobody@example.com');
    expect(sent).toEqual([]);
    expect(await test.db.$count(passwordResetTokens)).toBe(before);
  });

  it('sends nothing to a disabled account', async () => {
    await test.db.update(users).set({ isActive: false }).where(eq(users.id, shop.customerId));
    await resets.request(EMAIL);
    expect(sent).toEqual([]);
    expect(await rowsOf(shop.customerId)).toEqual([]);
  });

  it('leaves only the newest link working', async () => {
    await resets.request(EMAIL);
    await resets.request(EMAIL);
    const unused = await unusedRowsOf(shop.customerId);
    expect(unused.map((row) => row.tokenHash)).toEqual([
      hashToken(tokenIn(sent[1]!), SESSION_SECRET),
    ]);
  });

  it('leaves one working link when 5 requests arrive at once', async () => {
    await Promise.all(Array.from({ length: 5 }, () => resets.request(EMAIL)));
    expect(sent).toHaveLength(5);
    expect(await unusedRowsOf(shop.customerId)).toHaveLength(1);
  });

  it('does not touch the same email at another retailer', async () => {
    const other = await createShop(test.db);
    await resets.request(EMAIL);
    expect(await rowsOf(other.customerId)).toEqual([]);
    expect(await rowsOf(shop.customerId)).toHaveLength(1);
  });
});
