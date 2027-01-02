import { Injectable } from '@nestjs/common';
import { AttemptLimiter } from '../../common/attempt-limiter.js';

const WINDOW_MS = 15 * 60 * 1000;

/** Limits for "Forgot password?". Every request counts. Call these before the work. */
@Injectable()
export class PasswordLimiter {
  // Stops one visitor from filling somebody's inbox.
  private readonly linksPerAccount = new AttemptLimiter(5, WINDOW_MS);
  // Higher, because everyone in one store can share an address.
  private readonly linksPerAddress = new AttemptLimiter(30, WINDOW_MS);
  private readonly resetsPerAddress = new AttemptLimiter(30, WINDOW_MS);

  takeLink(address: string, email: string): void {
    this.linksPerAddress.take(address);
    this.linksPerAccount.take(`${address} ${email}`);
  }

  takeReset(address: string): void {
    this.resetsPerAddress.take(address);
  }
}
