import { ERROR_STATUS, type ErrorCode } from '@storeflow/shared';
import { DrizzleQueryError } from 'drizzle-orm';
import pg from 'pg';

/** Thrown by services when a request cannot be done. The caller sees the message and the details. */
export class AppError extends Error {
  override readonly name = 'AppError';
  readonly status: number;

  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly details: Record<string, unknown> = {},
    options?: ErrorOptions, // { cause } is logged, never sent to the caller
  ) {
    super(message, options);
    this.status = ERROR_STATUS[code];
  }
}

const MAX_CAUSES = 5; // stops an error that is its own cause from looping forever

/** Text for the log. Leaves out the values sent to the database, because they can be personal data. */
export function describeError(error: unknown, depth = 0): string {
  if (!(error instanceof Error)) return `Thrown value of type ${typeof error}`;
  // The stack starts with the message, which can hold those values, so keep only the call lines.
  const calls = (error.stack ?? '').split('\n').filter((line) => /^\s+at /.test(line));
  const text = [titleOf(error), ...calls].join('\n');
  if (!error.cause || depth >= MAX_CAUSES) return text;
  return `${text}\nCaused by: ${describeError(error.cause, depth + 1)}`;
}

function titleOf(error: Error): string {
  // Its message lists every parameter; the query itself only has $1, $2, ...
  if (error instanceof DrizzleQueryError) return `Failed query: ${error.query}`;
  if (error instanceof pg.DatabaseError) {
    const where = error.constraint ? ` (${error.constraint})` : '';
    // Codes starting with 22 mean a bad value, and Postgres repeats that value in the message.
    const message = error.code?.startsWith('22') ? 'invalid value' : error.message;
    return `Postgres ${error.code}${where}: ${message}`;
  }
  return `${error.name}: ${error.message}`;
}
