import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Env } from '@vestiq/shared';
import { ENV } from '../../env.token.js';
import { NotificationChannel, type NotificationMessage } from './notification-channel.js';

/** Stands in for real email: prints the message in the API terminal. */
@Injectable()
export class ConsoleChannel extends NotificationChannel {
  private readonly logger = new Logger('Notification');

  constructor(@Inject(ENV) private readonly env: Pick<Env, 'NODE_ENV'>) {
    super();
  }

  // The address is left out of both lines: logs must not hold personal data.
  async send({ subject, text }: NotificationMessage): Promise<void> {
    if (this.env.NODE_ENV === 'production') {
      // Anyone who can read the logs could use a reset link and take over the account.
      this.logger.warn(`Not sent, because no email service is set up: ${subject}`);
      return;
    }
    this.logger.log(`${subject}: ${text}`);
  }
}
