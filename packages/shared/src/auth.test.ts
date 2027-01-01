import { describe, expect, it } from 'vitest';
import { loginSchema } from './auth.js';

const messages = (input: unknown) =>
  loginSchema.safeParse(input).error?.issues.map((issue) => issue.message);

describe('loginSchema', () => {
  it('cleans the email but leaves the password exactly as typed', () => {
    expect(loginSchema.parse({ email: '  Asha@Example.com ', password: ' Secret 1 ' })).toEqual({
      email: 'asha@example.com',
      password: ' Secret 1 ',
    });
  });

  it.each([
    ['empty fields', { email: '', password: '' }],
    ['missing fields', {}],
    ['an email of only spaces', { email: '   ', password: '' }],
  ])('asks for both values once: %s', (_name, input) => {
    expect(messages(input)).toEqual(['Enter your email', 'Enter your password']);
  });

  it('rejects text that is not an email', () => {
    expect(messages({ email: 'asha', password: 'x' })).toEqual(['Enter a valid email address']);
  });

  it('rejects a very long password', () => {
    expect(messages({ email: 'asha@example.com', password: 'x'.repeat(201) })).toEqual([
      'This password is too long',
    ]);
  });
});
