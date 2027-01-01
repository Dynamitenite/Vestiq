import { createHash } from 'node:crypto';
import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import { and, eq, sql } from 'drizzle-orm';
import { idempotencyKeys } from '../db/schema.js';
import { AppError } from './errors.js';
import type { Tx } from './transaction.js';

const KEPT_FOR = sql`now() + interval '24 hours'`;
const MAX_KEY_LENGTH = 255;

export interface IdempotentRequest {
  retailerId: string;
  /** Part of what must match, so nobody can read another user's answer by sending their key. */
  userId: string;
  /** The action, for example `transfer.dispatch`. */
  scope: string;
  key: string;
  /** Everything that says what to do: the body, and the ids in the URL. */
  request: object;
}

/**
 * Runs `work` once per key. A repeat of the same request gets the first answer, without running it.
 * Call it inside `withTransaction`, and use the same `tx` in `work`: if the work fails, the key is
 * undone too, so the caller can try again. The answer is stored as JSON: use text for dates.
 */
export async function idempotent<T extends object>(
  tx: Tx,
  { retailerId, userId, scope, key, request }: IdempotentRequest,
  work: () => Promise<T>,
): Promise<T> {
  const requestHash = hashRequest({ userId, request });

  // Only one request can add the key. A repeat at the same moment waits here for the first to end.
  const [claimed] = await tx
    .insert(idempotencyKeys)
    .values({ retailerId, scope, key, requestHash, expiresAt: KEPT_FOR })
    .onConflictDoUpdate({
      target: [idempotencyKeys.retailerId, idempotencyKeys.scope, idempotencyKeys.key],
      set: { requestHash, response: null, expiresAt: KEPT_FOR },
      setWhere: sql`${idempotencyKeys.expiresAt} <= now()`, // an expired key counts as new
    })
    .returning({ id: idempotencyKeys.id });

  if (claimed) {
    const [saved] = await tx
      .update(idempotencyKeys)
      .set({ response: await work() })
      .where(eq(idempotencyKeys.id, claimed.id))
      .returning({ response: idempotencyKeys.response });
    return saved!.response as T; // read back, so the first answer and a repeat are identical
  }

  const [first] = await tx
    .select({ requestHash: idempotencyKeys.requestHash, response: idempotencyKeys.response })
    .from(idempotencyKeys)
    .where(
      and(
        eq(idempotencyKeys.retailerId, retailerId),
        eq(idempotencyKeys.scope, scope),
        eq(idempotencyKeys.key, key),
      ),
    );
  if (first!.requestHash !== requestHash) {
    throw new AppError(
      'IDEMPOTENCY_KEY_REUSED',
      'This Idempotency-Key was already used for a different request',
    );
  }
  return first!.response as T;
}

/** The same content gives the same hash, whatever the order of the fields. */
export function hashRequest(request: object): string {
  const text = JSON.stringify(request, (_key, value: unknown) =>
    value !== null && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)))
      : value,
  );
  return createHash('sha256').update(text).digest('hex');
}

/** Gives a controller method the Idempotency-Key header, and answers 400 if it is missing. */
export const IdempotencyKey = createParamDecorator((_data: unknown, context: ExecutionContext) => {
  const { headers } = context.switchToHttp().getRequest<{ headers: Record<string, unknown> }>();
  const key = headers['idempotency-key'];
  if (typeof key !== 'string' || key.length === 0 || key.length > MAX_KEY_LENGTH) {
    throw new AppError(
      'IDEMPOTENCY_KEY_REQUIRED',
      `Send an Idempotency-Key header of 1 to ${MAX_KEY_LENGTH} characters`,
    );
  }
  return key;
});
