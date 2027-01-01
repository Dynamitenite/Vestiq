import { loadEnv, loadRootEnv } from '@storeflow/shared';
import { runMigrations } from './run-migrations.js';

loadRootEnv();
await runMigrations(loadEnv().DATABASE_URL);
console.log('Migrations are up to date.');
