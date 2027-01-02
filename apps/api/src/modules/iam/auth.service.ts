import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type { Env, LoginInput, RegisterInput, UserRole } from '@vestiq/shared';
import { eq } from 'drizzle-orm';
import { AppError } from '../../common/errors.js';
import { tenantDb } from '../../common/tenant-db.js';
import { DB, type Database } from '../../db/database.module.js';
import { users } from '../../db/schema.js';
import { ENV } from '../../env.token.js';
import { hashPassword, verifyPassword } from './password.js';
import { SessionService } from './session.service.js';

// Checked when the email is unknown, so that answer takes as long as a wrong password.
const DUMMY_HASH = await hashPassword(randomUUID());

@Injectable()
export class AuthService {
  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(ENV) private readonly env: Env,
    private readonly sessions: SessionService,
  ) {}

  /** Every failure looks the same, so nobody can find out which emails have an account. */
  async login({ email, password }: LoginInput): Promise<{ token: string; role: UserRole }> {
    const shop = tenantDb(this.db, this.env.DEFAULT_RETAILER_ID);
    const [user] = await shop.select(users, eq(users.email, email));
    const passwordIsRight = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !passwordIsRight || !user.isActive) {
      throw new AppError('UNAUTHENTICATED', 'Email or password is incorrect');
    }
    const token = await this.sessions.create(user);
    return { token, role: user.role };
  }

  /** Creates a customer. Staff accounts come from invitations (US-05). */
  async register({ name, email, password }: RegisterInput): Promise<void> {
    const shop = tenantDb(this.db, this.env.DEFAULT_RETAILER_ID);
    const passwordHash = await hashPassword(password);
    // No "is this email free?" check first: two requests at the same moment would both pass it.
    const created = await shop
      .insert(users, { name, email, passwordHash, role: 'CUSTOMER' })
      .onConflictDoNothing({ target: [users.retailerId, users.email] })
      .returning({ id: users.id });
    if (created.length === 0) {
      const message = 'An account with this email already exists';
      throw new AppError('CONFLICT', message, { fields: { email: message } });
    }
  }
}
