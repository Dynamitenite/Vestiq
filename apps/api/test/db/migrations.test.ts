import { is } from 'drizzle-orm';
import { getTableConfig, PgTable } from 'drizzle-orm/pg-core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runMigrations } from '../../src/db/run-migrations.js';
import * as schema from '../../src/db/schema.js';
import { createTestDatabase } from './test-database.js';

let test: Awaited<ReturnType<typeof createTestDatabase>>;

const query = async <T extends object>(text: string) => (await test.db.$client.query<T>(text)).rows;

const readColumns = async () =>
  (
    await query<{ name: string }>(
      `select table_name || '.' || column_name as name
       from information_schema.columns where table_schema = 'public'`,
    )
  )
    .map((row) => row.name)
    .sort();

beforeAll(async () => {
  test = await createTestDatabase({ migrated: false });
  await runMigrations(test.url);
});

afterAll(async () => {
  await test?.close();
});

describe('migrations', () => {
  it('build every table and column of the schema files from an empty database', async () => {
    const expected = Object.values(schema)
      .filter((value) => is(value, PgTable))
      .map((table) => getTableConfig(table))
      .flatMap((table) => table.columns.map((column) => `${table.name}.${column.name}`))
      .sort();
    expect(expected.length).toBeGreaterThan(0);
    expect(await readColumns()).toEqual(expected);
  });

  it('change nothing when run a second time', async () => {
    const applied = () => query('select * from drizzle.__drizzle_migrations order by id');
    const [columnsBefore, appliedBefore] = [await readColumns(), await applied()];
    await runMigrations(test.url);
    expect(await readColumns()).toEqual(columnsBefore);
    expect(await applied()).toEqual(appliedBefore);
  });
});

describe('schema rules', () => {
  it('gives every table a retailer_id, except retailers and pincodes', async () => {
    const without = await query(
      `select table_name from information_schema.tables
       where table_schema = 'public' and table_name not in (
         select table_name from information_schema.columns
         where table_schema = 'public' and column_name = 'retailer_id' and is_nullable = 'NO')
       order by table_name`,
    );
    expect(without).toEqual([{ table_name: 'pincodes' }, { table_name: 'retailers' }]);
  });

  it('includes retailer_id in every link between tables', async () => {
    const links = await query<{ definition: string }>(
      `select conrelid::regclass || ' ' || pg_get_constraintdef(oid) as definition
       from pg_constraint where contype = 'f' and connamespace = 'public'::regnamespace`,
    );
    const tenantLink = /FOREIGN KEY \(retailer_id, \w+\) REFERENCES \w+\(retailer_id, id\)/;
    const retailerLink = /FOREIGN KEY \(retailer_id\) REFERENCES retailers\(id\)/;
    expect(links.length).toBeGreaterThan(0);
    expect(
      links
        .map((link) => link.definition)
        .filter((text) => !tenantLink.test(text) && !retailerLink.test(text)),
    ).toEqual([]);
  });

  it('has only hash columns for session, reset and invitation tokens', async () => {
    const tokenColumns = (await readColumns()).filter((name) => /\..*token/.test(name));
    expect(tokenColumns).toEqual([
      'invitations.token_hash',
      'password_reset_tokens.token_hash',
      'sessions.token_hash',
    ]);
  });
});
