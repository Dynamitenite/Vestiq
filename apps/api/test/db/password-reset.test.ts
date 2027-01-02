import { and, eq, isNull, sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { passwordResetTokens, users } from '../../src/db/schema.js';
import { PasswordResetService } from '../../src/modules/iam/password-reset.service.js';
import { hashPassword, verifyPassword } from '../../src/modules/iam/password.js';
import { SessionService } from '../../src/modules/iam/session.service.js';
import { hashToken } from '../../src/modules/iam/token.js';
import type { NotificationMessage } from '../../src/modules/notifications/notification-channel.js';
import { createShop, createTestDatabase } from './test-database.js';

const EMAIL = 'asha@example.com'; // the customer from createShop
const SESSION_SECRET = 'x'.repeat(32);
const OLD_PASSWORD = 'the-old-password-1';
const NEW_PASSWORD = 'the-new-password-2';

let test: Awaited<ReturnType<typeof createTestDatabase>>;
let shop: Awaited<ReturnType<typeof createShop>>;
let sent: NotificationMessage[];
let sessions: SessionService;
let resets: PasswordResetService;

beforeAll(async () => {
  test = await createTestDatabase();
});

// A new retailer for every test, so they cannot affect each other.
beforeEach(async () => {
  shop = await createShop(test.db);
  sent = [];
  sessions = new SessionService(test.db, { SESSION_SECRET });
  resets = new PasswordResetService(
    test.db,
    {
      DEFAULT_RETAILER_ID: shop.retailerId,
      SESSION_SECRET,
      WEB_ORIGIN: 'http://localhost:3000',
    },
    { send: async (message) => void sent.push(message) },
    sessions,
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
const userRow = async (id: string) =>
  (await test.db.select().from(users).where(eq(users.id, id)))[0]!;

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

describe('PasswordResetService.reset', () => {
  const REFUSED = {
    code: 'BAD_REQUEST',
    message: 'This reset link has expired or was already used',
  };
  let token: string;

  beforeEach(async () => {
    const passwordHash = await hashPassword(OLD_PASSWORD);
    await test.db.update(users).set({ passwordHash }).where(eq(users.id, shop.customerId));
    await resets.request(EMAIL);
    token = tokenIn(sent[0]!);
  });

  const passwordIs = async (password: string) =>
    verifyPassword(password, (await userRow(shop.customerId)).passwordHash);

  async function expectRefused(badToken: string) {
    await expect(resets.reset({ token: badToken, password: NEW_PASSWORD })).rejects.toMatchObject(
      REFUSED,
    );
    expect(await passwordIs(OLD_PASSWORD)).toBe(true);
  }

  it('replaces the old password with the new one', async () => {
    await resets.reset({ token, password: NEW_PASSWORD });
    expect(await passwordIs(NEW_PASSWORD)).toBe(true);
    expect(await passwordIs(OLD_PASSWORD)).toBe(false);
  });

  it('signs the user out on every device', async () => {
    const user = { id: shop.customerId, retailerId: shop.retailerId };
    const devices = [await sessions.create(user), await sessions.create(user)];
    await resets.reset({ token, password: NEW_PASSWORD });
    for (const device of devices) expect(await sessions.find(device)).toBeUndefined();
  });

  it('refuses a link that was already used', async () => {
    await resets.reset({ token, password: NEW_PASSWORD });
    await expect(resets.reset({ token, password: 'a-third-password-3' })).rejects.toMatchObject(
      REFUSED,
    );
    expect(await passwordIs(NEW_PASSWORD)).toBe(true);
  });

  it('refuses an expired link', async () => {
    await test.db
      .update(passwordResetTokens)
      .set({ expiresAt: sql`now() - interval '1 second'` })
      .where(eq(passwordResetTokens.userId, shop.customerId));
    await expectRefused(token);
  });

  it('refuses an older link after a newer one was sent', async () => {
    await resets.request(EMAIL);
    await expectRefused(token);
  });

  it('refuses an unknown link', async () => {
    await expectRefused('A'.repeat(43));
  });

  it('refuses the link if the account was disabled after it was sent', async () => {
    const session = await sessions.create({ id: shop.customerId, retailerId: shop.retailerId });
    await test.db.update(users).set({ isActive: false }).where(eq(users.id, shop.customerId));
    await expectRefused(token);

    // Everything was undone: the link is still unused and the session was not ended by the reset.
    expect(await unusedRowsOf(shop.customerId)).toHaveLength(1);
    await test.db.update(users).set({ isActive: true }).where(eq(users.id, shop.customerId));
    expect(await sessions.find(session)).toBeDefined();
  });

  it('works for exactly one of 10 requests with the same link at once', async () => {
    const passwords = Array.from({ length: 10 }, (_, i) => `password-number-${i}`);
    const results = await Promise.allSettled(
      passwords.map((password) => resets.reset({ token, password })),
    );
    const winners = passwords.filter((_, i) => results[i]!.status === 'fulfilled');
    expect(winners).toHaveLength(1);
    expect(await passwordIs(winners[0]!)).toBe(true);
    for (const result of results) {
      if (result.status === 'rejected') expect(result.reason).toMatchObject(REFUSED);
    }
  });

  it('refuses a link of another retailer', async () => {
    const other = await createShop(test.db);
    const otherToken = 'B'.repeat(43);
    await test.db.insert(passwordResetTokens).values({
      retailerId: other.retailerId,
      userId: other.customerId,
      tokenHash: hashToken(otherToken, SESSION_SECRET),
      expiresAt: sql`now() + interval '30 minutes'`,
    });
    const before = await userRow(other.customerId);
    await expectRefused(otherToken);
    expect(await userRow(other.customerId)).toEqual(before);
    expect(await unusedRowsOf(other.customerId)).toHaveLength(1);
  });
});
