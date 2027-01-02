import { Inject, Injectable } from '@nestjs/common';
import type { Store, StoreInput } from '@vestiq/shared';
import { eq } from 'drizzle-orm';
import type { SessionUser } from '../../common/auth.js';
import { AppError } from '../../common/errors.js';
import { tenantDb } from '../../common/tenant-db.js';
import { withTransaction } from '../../common/transaction.js';
import { DB, type Database } from '../../db/database.module.js';
import { auditLog, pincodes, stores } from '../../db/schema.js';

@Injectable()
export class StoresService {
  constructor(@Inject(DB) private readonly db: Database) {}

  /** Every store of the user's retailer, also the inactive ones. */
  async list(user: SessionUser): Promise<Store[]> {
    const rows = await tenantDb(this.db, user.retailerId).select(stores).orderBy(stores.code);
    return rows.map(toStore);
  }

  async create(user: SessionUser, input: StoreInput): Promise<Store> {
    return withTransaction(this.db, async (tx) => {
      // Allocation needs the position of a store to find the nearest one (ARCHITECTURE.md section 8).
      const [place] = await tx.select().from(pincodes).where(eq(pincodes.pincode, input.pincode));
      if (!place) {
        const message = 'This pincode is not in our list. Check the number';
        throw new AppError('BAD_REQUEST', message, { fields: { pincode: message } });
      }

      const shop = tenantDb(tx, user.retailerId);
      // No "is this code free?" check first: two requests at the same moment would both pass it.
      const [created] = await shop
        .insert(stores, { ...input, lat: place.lat, lng: place.lng })
        .onConflictDoNothing({ target: [stores.retailerId, stores.code] })
        .returning();
      if (!created) {
        const message = 'A store with this code already exists';
        throw new AppError('CONFLICT', message, { fields: { code: message } });
      }

      await shop.insert(auditLog, {
        actorUserId: user.id,
        action: 'store.created',
        entity: 'stores',
        entityId: created.id,
        after: input,
      });
      return toStore(created);
    });
  }
}

/** Leaves out what the browser does not need: the retailer, the position and the timestamps. */
function toStore(row: typeof stores.$inferSelect): Store {
  const { id, code, name, type, address, pincode, phone, canShip, canPickup, isActive } = row;
  return { id, code, name, type, address, pincode, phone, canShip, canPickup, isActive };
}
