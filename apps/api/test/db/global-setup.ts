import { PostgreSqlContainer } from '@testcontainers/postgresql';
import type { TestProject } from 'vitest/node';
import { runMigrations } from '../../src/db/run-migrations.js';

declare module 'vitest' {
  export interface ProvidedContext {
    postgresUrl: string;
  }
}

/** Starts one Postgres for the whole run and migrates one database, which each test file copies. */
export default async function setup(project: TestProject) {
  const container = await new PostgreSqlContainer('postgres:16')
    .withDatabase('template_storeflow')
    .withTmpFs({ '/var/lib/postgresql/data': 'rw' }) // in memory: faster, and nothing is left behind
    .start();
  await runMigrations(container.getConnectionUri());
  project.provide('postgresUrl', container.getConnectionUri());
  return async () => {
    await container.stop();
  };
}
