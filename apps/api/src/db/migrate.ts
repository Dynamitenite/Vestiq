import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadEnv, loadRootEnv } from '@storeflow/shared';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';

loadRootEnv();
const env = loadEnv();

// The SQL files stay in src/; this script runs from dist/db/.
const migrationsFolder = fileURLToPath(new URL('../../src/db/migrations', import.meta.url));
const pool = new pg.Pool({ connectionString: env.DATABASE_URL, max: 1 });

try {
  await pool.query('select 1'); // fail loudly if the database is unreachable
  if (existsSync(`${migrationsFolder}/meta/_journal.json`)) {
    await migrate(drizzle(pool), { migrationsFolder });
    console.log('Migrations are up to date.');
  } else {
    console.log('Database reachable. No migrations yet (added in F-02).');
  }
} finally {
  await pool.end();
}
