import {
  type DynamicModule,
  Inject,
  Logger,
  Module,
  type OnApplicationShutdown,
} from '@nestjs/common';
import type { Env } from '@storeflow/shared';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from './schema.js';

/** Injection token for the one database client the whole app shares. */
export const DB = Symbol('DB');

export function createDatabase(url: string) {
  const pool = new pg.Pool({ connectionString: url, connectionTimeoutMillis: 5000 });
  // Without this listener, Node would stop the whole API when Postgres restarts.
  pool.on('error', (error) => {
    new Logger('Database').warn(`Lost an idle connection: ${error.message}`);
  });
  return drizzle(pool, { schema });
}

export type Database = ReturnType<typeof createDatabase>;

/** Opens no connection until the first query, so the API can start while Postgres is down. */
@Module({})
export class DatabaseModule implements OnApplicationShutdown {
  constructor(@Inject(DB) private readonly db: Database) {}

  static register(env: Env): DynamicModule {
    return {
      module: DatabaseModule,
      global: true,
      providers: [{ provide: DB, useFactory: () => createDatabase(env.DATABASE_URL) }],
      exports: [DB],
    };
  }

  /** Runs after the HTTP server has closed, so running requests can finish first. */
  async onApplicationShutdown() {
    await this.db.$client.end();
  }
}
