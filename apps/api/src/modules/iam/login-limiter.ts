import { Injectable } from '@nestjs/common';
import { AttemptLimiter } from '../../common/attempt-limiter.js';

const WINDOW_MS = 15 * 60 * 1000;

/** Slows down password guessing. Only failed logins count. */
@Injectable()
export class LoginLimiter {
  // With the address in the key, a stranger cannot lock the real user out.
  private readonly perAccount = new AttemptLimiter(10, WINDOW_MS);
  // Higher, because everyone in one store can share an address.
  private readonly perAddress = new AttemptLimiter(100, WINDOW_MS);

  async run<T>(address: string, email: string, login: () => Promise<T>): Promise<T> {
    const account = `${address} ${email}`;
    this.perAddress.take(address);
    this.perAccount.take(account);
    const result = await login();
    this.perAddress.giveBack(address);
    this.perAccount.giveBack(account);
    return result;
  }
}
