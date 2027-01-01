import { fileURLToPath } from 'node:url';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';

// The SQL files stay in src/. This path works from both src/db/ (tests) and dist/db/ (build).
const migrationsFolder = fileURLToPath(new URL('../../src/db/migrations', import.meta.url));

/** Applies every migration that this database does not have yet. */
export async function runMigrations(databaseUrl: string): Promise<void> {
  const pool = new pg.Pool({ connectionString: databaseUrl, max: 1 });
  try {
    await pool.query('select 1'); // fail loudly if the database is unreachable
    await migrate(drizzle(pool), { migrationsFolder });
  } finally {
    await pool.end();
  }
}
