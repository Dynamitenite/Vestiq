import { loadEnv, loadRootEnv } from '@vestiq/shared';
import { createDatabase } from './database.module.js';
import { DEMO_PINCODES, DEMO_STORES } from './demo-stores.js';
import { DEMO_PASSWORD, DEMO_USERS, seedDemo } from './seed-demo.js';

loadRootEnv();
const env = loadEnv();
if (env.NODE_ENV === 'production') {
  throw new Error('db:seed creates users with a known password, so it does not run in production');
}

const db = createDatabase(env.DATABASE_URL);
try {
  await seedDemo(db);
} finally {
  await db.$client.end();
}
console.log(`Demo users, all with the password ${DEMO_PASSWORD}:`);
for (const { email, role } of DEMO_USERS) console.log(`  ${email} (${role})`);
console.log(`Demo stores, and ${DEMO_PINCODES.length} pincodes:`);
for (const { code, name, pincode } of DEMO_STORES) console.log(`  ${code} ${name} (${pincode})`);
