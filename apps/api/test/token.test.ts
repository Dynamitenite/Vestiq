import { expect, it } from 'vitest';
import { createToken, hashToken } from '../src/modules/iam/token.js';

it('makes a different token each time, safe to put in a link', () => {
  const tokens = Array.from({ length: 100 }, createToken);
  expect(new Set(tokens).size).toBe(100);
  for (const token of tokens) expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
});

it('gives the same hash for the same token, and another one for another token or secret', () => {
  const hash = hashToken('token', 'secret');
  expect(hashToken('token', 'secret')).toBe(hash);
  expect(hashToken('other', 'secret')).not.toBe(hash);
  expect(hashToken('token', 'other')).not.toBe(hash);
  expect(hash).not.toContain('token');
});
