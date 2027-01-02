import { Injectable } from '@nestjs/common';
import { AttemptLimiter } from '../../common/attempt-limiter.js';

/**
 * Registrations allowed from one address in 15 minutes. Successful ones count too: this slows
 * down both fake accounts and finding out which emails have one. Call `take` before the work.
 */
@Injectable()
export class RegisterLimiter extends AttemptLimiter {
  constructor() {
    super(30, 15 * 60 * 1000); // not lower, because everyone in one store can share an address
  }
}
