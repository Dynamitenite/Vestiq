import { Inject, Injectable } from '@nestjs/common';
import type { ProfileInput } from '@vestiq/shared';
import { eq } from 'drizzle-orm';
import type { SessionUser } from '../../common/auth.js';
import { tenantDb } from '../../common/tenant-db.js';
import { DB, type Database } from '../../db/database.module.js';
import { users } from '../../db/schema.js';

@Injectable()
export class ProfileService {
  constructor(@Inject(DB) private readonly db: Database) {}

  /** `user` must be the signed-in user: nobody can change the profile of someone else. */
  async update(user: SessionUser, { name, phone }: ProfileInput): Promise<void> {
    await tenantDb(this.db, user.retailerId).update(users, { name, phone }, eq(users.id, user.id));
  }
}
