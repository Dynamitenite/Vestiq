import { randomUUIDv7 } from 'node:crypto';
import { type SQL, sql } from 'drizzle-orm';
import { type AnyPgColumn, foreignKey, timestamp, unique, uuid } from 'drizzle-orm/pg-core';

/** UUID v7 starts with the time, so new rows land at the end of the index. Made here: Postgres 16 cannot. */
export const id = () =>
  uuid('id')
    .primaryKey()
    .$defaultFn(() => randomUUIDv7());

export const timestamptz = (name: string) => timestamp(name, { withTimezone: true });

export const createdAt = () => timestamptz('created_at').notNull().defaultNow();

/** Drizzle updates this on every update; raw SQL updates must set updated_at themselves. */
export const updatedAt = () =>
  timestamptz('updated_at')
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

interface TenantColumns {
  retailerId: AnyPgColumn;
  id: AnyPgColumn;
}

/** Every table that tenantFk points at needs this: a foreign key must target a unique column set. */
export const tenantKey = (name: string, table: TenantColumns) =>
  unique(name).on(table.retailerId, table.id);

/**
 * Foreign key on (retailer_id, column), so a row can only point at a row of the same retailer.
 * If the column is nullable and null, Postgres skips the check.
 */
export const tenantFk = (
  name: string,
  table: { retailerId: AnyPgColumn },
  column: AnyPgColumn,
  parent: TenantColumns,
) =>
  foreignKey({
    name,
    columns: [table.retailerId, column],
    foreignColumns: [parent.retailerId, parent.id],
  });

/** CHECK condition `column in ('A', 'B')`. Only for our own constant lists, never for user input. */
export const oneOf = (column: AnyPgColumn, values: readonly string[]): SQL =>
  sql`${column} in (${sql.raw(values.map((v) => `'${v}'`).join(', '))})`;
