import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from '../src/modules/iam/password.js';

describe('passwords', () => {
  it('accepts the right password and rejects others', async () => {
    const stored = await hashPassword('Correct horse 1');
    expect(await verifyPassword('Correct horse 1', stored)).toBe(true);
    expect(await verifyPassword('correct horse 1', stored)).toBe(false);
    expect(await verifyPassword('', stored)).toBe(false);
  });

  it('never stores the password, and gives two users with the same one different hashes', async () => {
    const [first, second] = await Promise.all([hashPassword('same'), hashPassword('same')]);
    expect(first).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(first).not.toContain('same');
    expect(first).not.toBe(second);
  });

  it('reads a hash made by the official argon2 program, with a different cost', async () => {
    const official =
      '$argon2id$v=19$m=256,t=2,p=1$c29tZXNhbHQ$nf65EOgLrQMR/uIPnA4rEsF5h7TKyQwu9U1bMCHGi/4';
    expect(await verifyPassword('password', official)).toBe(true);
    expect(await verifyPassword('Password', official)).toBe(false);
  });

  it('rejects everything when the stored text is not a hash', async () => {
    expect(await verifyPassword('not-a-real-hash', 'not-a-real-hash')).toBe(false);
    expect(await verifyPassword('', '')).toBe(false);
  });
});
