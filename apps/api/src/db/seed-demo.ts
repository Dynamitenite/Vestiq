import { DEMO_RETAILER_ID, type UserRole } from '@vestiq/shared';
import { hashPassword } from '../modules/iam/password.js';
import type { Database } from './database.module.js';
import { DEMO_PINCODES, DEMO_STORES } from './demo-stores.js';
import { pincodes, retailers, stores, users } from './schema.js';

/** Everyone can read this password here, so these users must never exist in production. */
export const DEMO_PASSWORD = 'Vestiq-demo-1';

export const DEMO_USERS: { email: string; name: string; role: UserRole }[] = [
  { email: 'admin@vestiq.test', name: 'Demo Admin', role: 'ADMIN' },
  { email: 'manager@vestiq.test', name: 'Demo Manager', role: 'STORE_MANAGER' },
  { email: 'staff@vestiq.test', name: 'Demo Staff', role: 'STORE_STAFF' },
  { email: 'customer@vestiq.test', name: 'Demo Customer', role: 'CUSTOMER' },
];

/** Safe to run again: it adds what is missing and resets the demo users and stores, nothing else. */
export async function seedDemo(db: Database): Promise<void> {
  await db
    .insert(retailers)
    .values({ id: DEMO_RETAILER_ID, name: 'Vestiq Demo' })
    .onConflictDoNothing();

  for (const user of DEMO_USERS) {
    const values = {
      ...user,
      phone: null,
      passwordHash: await hashPassword(DEMO_PASSWORD),
      isActive: true,
    };
    await db
      .insert(users)
      .values({ ...values, retailerId: DEMO_RETAILER_ID })
      .onConflictDoUpdate({ target: [users.retailerId, users.email], set: values });
  }

  // Existing rows stay: F-05 may have loaded more exact positions.
  await db
    .insert(pincodes)
    .values(DEMO_PINCODES.map((place) => ({ ...place, city: 'Coimbatore', state: 'Tamil Nadu' })))
    .onConflictDoNothing();

  for (const store of DEMO_STORES) {
    const { lat, lng } = DEMO_PINCODES.find(({ pincode }) => pincode === store.pincode)!;
    const values = { ...store, lat, lng, isActive: true };
    await db
      .insert(stores)
      .values({ ...values, retailerId: DEMO_RETAILER_ID })
      .onConflictDoUpdate({ target: [stores.retailerId, stores.code], set: values });
  }
}
