import { AppError } from './errors.js';

const CLEAN_UP_AT = 10_000;

/**
 * Allows `max` attempts per key in each time window, then answers 429 RATE_LIMITED.
 * It counts in memory, so each API process has its own count.
 */
export class AttemptLimiter {
  private readonly windows = new Map<string, { used: number; endsAt: number }>();

  constructor(
    private readonly max: number,
    private readonly windowMs: number,
  ) {}

  /** Call before the work, so that many requests at the same moment cannot slip past. */
  take(key: string): void {
    const now = Date.now();
    if (this.windows.size >= CLEAN_UP_AT) this.removeEnded(now);

    let window = this.windows.get(key);
    if (!window || window.endsAt <= now) {
      window = { used: 0, endsAt: now + this.windowMs };
      this.windows.set(key, window);
    }
    if (window.used >= this.max) {
      throw new AppError('RATE_LIMITED', 'Too many attempts. Please wait and try again', {
        retryAfterSeconds: Math.ceil((window.endsAt - now) / 1000),
      });
    }
    window.used++;
  }

  /** Call after a success, if only failures should count. */
  giveBack(key: string): void {
    const window = this.windows.get(key);
    if (window && window.used > 0) window.used--;
  }

  private removeEnded(now: number) {
    for (const [key, window] of this.windows) {
      if (window.endsAt <= now) this.windows.delete(key);
    }
  }
}
