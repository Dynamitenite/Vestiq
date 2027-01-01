import { createHmac, randomBytes } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type { Env } from '@vestiq/shared';
import { and, eq, gt, isNull, sql } from 'drizzle-orm';
import type { SessionUser } from '../../common/auth.js';
import { tenantDb } from '../../common/tenant-db.js';
import { DB, type Database } from '../../db/database.module.js';
import { sessions, userStoreAssignments, users } from '../../db/schema.js';
import { ENV } from '../../env.token.js';

export const SESSION_DAYS = 7;

@Injectable()
export class SessionService {
  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(ENV) private readonly env: Pick<Env, 'SESSION_SECRET'>,
  ) {}

  /** Starts a session. The returned token goes into the cookie and is not kept anywhere else. */
  async create(user: { id: string; retailerId: string }): Promise<string> {
    const token = randomBytes(32).toString('base64url');
    await tenantDb(this.db, user.retailerId).insert(sessions, {
      userId: user.id,
      tokenHash: this.hash(token),
      expiresAt: sql`now() + make_interval(days => ${SESSION_DAYS})`,
    });
    return token;
  }

  /** The user behind a token, or undefined if it is unknown, expired, revoked or the user is disabled. */
  async find(token: string): Promise<SessionUser | undefined> {
    // Not through tenantDb: this lookup is what tells us the retailer.
    const [user] = await this.db
      .select({
        id: users.id,
        retailerId: users.retailerId,
        email: users.email,
        name: users.name,
        phone: users.phone,
        role: users.role,
        storeIds: sql<string[]>`array(
          select ${userStoreAssignments.storeId} from ${userStoreAssignments}
          where ${userStoreAssignments.userId} = ${users.id}
          order by 1
        )`,
      })
      .from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId))
      .where(
        and(
          eq(sessions.tokenHash, this.hash(token)),
          isNull(sessions.revokedAt),
          gt(sessions.expiresAt, sql`now()`),
          eq(users.isActive, true),
        ),
      );
    return user;
  }

  /** Ends one session. Other devices of the same user stay signed in. */
  async revoke(token: string): Promise<void> {
    await this.db
      .update(sessions)
      .set({ revokedAt: sql`now()` })
      .where(and(eq(sessions.tokenHash, this.hash(token)), isNull(sessions.revokedAt)));
  }

  /** The token is long and random, so a fast hash is safe here. Passwords need the slow one. */
  private hash(token: string): string {
    return createHmac('sha256', this.env.SESSION_SECRET).update(token).digest('hex');
  }
}
