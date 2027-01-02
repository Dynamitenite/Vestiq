import { Inject, Injectable } from '@nestjs/common';
import type { Env, ResetPasswordInput } from '@vestiq/shared';
import { and, eq, gt, isNull, sql } from 'drizzle-orm';
import { AppError } from '../../common/errors.js';
import { tenantDb } from '../../common/tenant-db.js';
import { withTransaction } from '../../common/transaction.js';
import { DB, type Database } from '../../db/database.module.js';
import { passwordResetTokens, users } from '../../db/schema.js';
import { ENV } from '../../env.token.js';
import { NotificationChannel } from '../notifications/notification-channel.js';
import { hashPassword } from './password.js';
import { SessionService } from './session.service.js';
import { createToken, hashToken } from './token.js';

const LINK_MINUTES = 30;

@Injectable()
export class PasswordResetService {
  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(ENV)
    private readonly env: Pick<Env, 'DEFAULT_RETAILER_ID' | 'SESSION_SECRET' | 'WEB_ORIGIN'>,
    private readonly notifications: NotificationChannel,
    private readonly sessions: SessionService,
  ) {}

  /**
   * Sends a reset link if the email has an active account, and does nothing if it has none.
   * The caller must not tell the visitor which of the two happened.
   */
  async request(email: string): Promise<void> {
    const token = createToken();
    const user = await withTransaction(this.db, async (tx) => {
      const shop = tenantDb(tx, this.env.DEFAULT_RETAILER_ID);
      // The lock makes two requests at the same moment wait for each other, so one link is left.
      const [found] = await shop
        .select(users, eq(users.email, email), eq(users.isActive, true))
        .for('update');
      if (!found) return undefined;

      // Only the newest link works: older ones count as used.
      await shop.update(
        passwordResetTokens,
        { usedAt: sql`now()` },
        and(eq(passwordResetTokens.userId, found.id), isNull(passwordResetTokens.usedAt))!,
      );
      await shop.insert(passwordResetTokens, {
        userId: found.id,
        tokenHash: hashToken(token, this.env.SESSION_SECRET),
        expiresAt: sql`now() + make_interval(mins => ${LINK_MINUTES})`,
      });
      return found;
    });
    if (!user) return;

    // After the transaction, because that can run twice and a message cannot be taken back.
    const link = `${this.env.WEB_ORIGIN}/reset-password?token=${token}`;
    await this.notifications.send({
      to: user.email,
      subject: 'Reset your Vestiq password',
      text: `Open this link within ${LINK_MINUTES} minutes to choose a new password: ${link}`,
    });
  }

  /**
   * Uses the link once to set a new password, and signs the user out on every device.
   * Every refusal looks the same, so a link tells nobody anything about the account.
   */
  async reset({ token, password }: Pick<ResetPasswordInput, 'token' | 'password'>): Promise<void> {
    // Before the transaction, because it is slow on purpose and would hold the locks.
    const passwordHash = await hashPassword(password);
    await withTransaction(this.db, async (tx) => {
      const shop = tenantDb(tx, this.env.DEFAULT_RETAILER_ID);
      // Checks the link and uses it up in one statement, so two requests cannot both pass.
      const [link] = await shop
        .update(
          passwordResetTokens,
          { usedAt: sql`now()` },
          and(
            eq(passwordResetTokens.tokenHash, hashToken(token, this.env.SESSION_SECRET)),
            isNull(passwordResetTokens.usedAt),
            gt(passwordResetTokens.expiresAt, sql`now()`),
          )!,
        )
        .returning({ userId: passwordResetTokens.userId });
      if (!link) throw linkNotValid();

      // The account can have been disabled after the link was sent.
      const [user] = await shop
        .update(users, { passwordHash }, and(eq(users.id, link.userId), eq(users.isActive, true))!)
        .returning({ id: users.id, retailerId: users.retailerId });
      if (!user) throw linkNotValid();

      await this.sessions.revokeAll(tx, user);
    });
  }
}

const linkNotValid = () =>
  new AppError('BAD_REQUEST', 'This reset link has expired or was already used');
