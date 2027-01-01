import { and, eq, type SQL, sql } from 'drizzle-orm';
import type {
  AnyPgColumn,
  PgInsertValue,
  PgSelectBase,
  PgTable,
  PgUpdateSetSource,
} from 'drizzle-orm/pg-core';
import type { Database } from '../db/database.module.js';
import type { Tx } from './transaction.js';

/** Any table with a retailer_id: all of them except `retailers` and `pincodes`. */
type TenantTable = PgTable & { retailerId: AnyPgColumn };

/** The values without the retailer. Giving one anyway is a type error. */
type WithoutRetailer<Values> = Omit<Values, 'retailerId'> & { retailerId?: never };
type NewRow<T extends TenantTable> = WithoutRetailer<PgInsertValue<T>>;
type Changes<T extends TenantTable> = WithoutRetailer<PgUpdateSetSource<T>>;

// Drizzle's own type for a select that already has its where: a second one would replace ours.
type Selected<T extends TenantTable> = Omit<
  PgSelectBase<
    T['_']['name'],
    T['_']['columns'],
    'single',
    Record<T['_']['name'], 'not-null'>,
    false,
    'where' | '$dynamic'
  >,
  'where' | '$dynamic'
>;

/**
 * The database as one retailer sees it: every query only reaches that retailer's rows.
 * `retailerId` must come from the session, never from the request body or the URL.
 */
export function tenantDb(db: Database | Tx, retailerId: string) {
  /** For joins and other custom queries. Give each condition here, not in a second `.where()`. */
  const where = (table: TenantTable, ...conditions: (SQL | undefined)[]): SQL =>
    and(
      eq(table.retailerId, retailerId),
      // Brackets, because in `retailer and a or b` the `or b` would reach every retailer.
      ...conditions.map((condition) => condition && sql`(${condition})`),
    )!;

  return {
    where,

    /** Conditions are optional. Goes on like any Drizzle query: `.orderBy()`, `.for('update')`. */
    select: <T extends TenantTable>(table: T, ...conditions: (SQL | undefined)[]) =>
      db
        .select()
        .from(table as PgTable)
        .where(where(table, ...conditions)) as unknown as Selected<T>,

    insert<T extends TenantTable>(table: T, values: NewRow<T> | NewRow<T>[]) {
      const rows = (Array.isArray(values) ? values : [values]).map((row) => ({
        ...row,
        retailerId,
      }));
      const query = db.insert(table).values(rows as unknown as PgInsertValue<T>[]);
      // On a conflict it would update the existing row, even if that is another retailer's.
      return query as Omit<typeof query, 'onConflictDoUpdate' | '$dynamic'>;
    },

    /** The condition is required, so nobody changes every row by accident. */
    update: <T extends TenantTable>(table: T, changes: Changes<T>, condition: SQL) =>
      db
        .update(table)
        // Drizzle skips undefined, so a row can never be moved to another retailer.
        .set({ ...changes, retailerId: undefined } as unknown as PgUpdateSetSource<T>)
        .where(where(table, condition)),

    /** The condition is required, so nobody deletes every row by accident. */
    delete: <T extends TenantTable>(table: T, condition: SQL) =>
      db.delete(table).where(where(table, condition)),
  };
}

export type TenantDb = ReturnType<typeof tenantDb>;
