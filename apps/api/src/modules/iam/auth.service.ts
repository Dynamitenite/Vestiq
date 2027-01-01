import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type { Env, LoginInput, UserRole } from '@vestiq/shared';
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
}
