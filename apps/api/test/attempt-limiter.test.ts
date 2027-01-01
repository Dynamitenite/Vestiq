import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AttemptLimiter } from '../src/common/attempt-limiter.js';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

it('blocks a key after the maximum, until its window ends', () => {
  const limiter = new AttemptLimiter(2, 60_000);
  limiter.take('a');
  vi.advanceTimersByTime(20_000);
  limiter.take('a');
  expect(() => limiter.take('a')).toThrow(
    expect.objectContaining({ code: 'RATE_LIMITED', details: { retryAfterSeconds: 40 } }),
  );
  limiter.take('b'); // other keys are not affected

  vi.advanceTimersByTime(40_000);
  limiter.take('a');
});

it('does not count an attempt that was given back', () => {
  const limiter = new AttemptLimiter(1, 60_000);
  limiter.take('a');
  limiter.giveBack('a');
  limiter.take('a');
  expect(() => limiter.take('a')).toThrow();
});
