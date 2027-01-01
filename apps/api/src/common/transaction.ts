import { setTimeout as sleep } from 'node:timers/promises';
import { Logger } from '@nestjs/common';
import pg from 'pg';
import type { Database } from '../db/database.module.js';
import { AppError } from './errors.js';

/** The database inside a transaction. Functions that must run in one take this, not `Database`. */
export type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];

const MAX_ATTEMPTS = 3;
const MAX_WAIT_MS = 50;
// Postgres cancelled us only because two transactions collided: deadlock, serialization failure.
const COLLISION_CODES = ['40P01', '40001'];

const logger = new Logger('Transaction');

/**
 * Runs `work` in one transaction: everything is saved, or nothing is.
 * After a collision it starts again, so `work` can run more than once. It must only touch the
 * database: no emails, no HTTP calls, no changes to variables outside it.
 */
export async function withTransaction<T>(db: Database, work: (tx: Tx) => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await db.transaction(work);
    } catch (error) {
      if (!isRetryable(error)) throw error;
      if (attempt === MAX_ATTEMPTS) {
        throw new AppError(
          'SERVICE_BUSY',
          'The system is busy, please try again',
          {},
          { cause: error },
        );
      }
      logger.warn(`Collided with another transaction, attempt ${attempt} of ${MAX_ATTEMPTS}`);
      // Random, so that the two do not meet again at the same moment.
      await sleep(Math.random() * MAX_WAIT_MS * attempt);
    }
  }
}

/**
 * True if the whole transaction should start again. Code that catches errors inside a transaction,
 * such as a savepoint per store, must rethrow these instead of treating them as "no stock".
 */
export function isRetryable(error: unknown): boolean {
  // Drizzle wraps the Postgres error in its own.
  const cause = error instanceof Error && error.cause ? error.cause : error;
  return cause instanceof pg.DatabaseError && COLLISION_CODES.includes(cause.code ?? '');
}
