import { describe, expect, it } from 'vitest';
import { loginSchema, registerSchema } from './auth.js';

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

describe('registerSchema', () => {
  const valid = {
    name: 'Asha Kumar',
    email: 'asha@example.com',
    password: 'longenough',
    confirmPassword: 'longenough',
  };
  const errors = (changes: object) =>
    registerSchema
      .safeParse({ ...valid, ...changes })
      .error?.issues.map(({ path, message }) => [path.join('.'), message]);

  it('cleans the name and email, and drops everything else', () => {
    const input = { ...valid, name: ' Asha Kumar ', email: ' Asha@Example.com ', role: 'ADMIN' };
    expect(registerSchema.parse(input)).toEqual(valid);
  });

  it('leaves the password exactly as typed', () => {
    const password = ' spaces count ';
    const input = { ...valid, password, confirmPassword: password };
    expect(registerSchema.parse(input).password).toBe(password);
    expect(errors({ password, confirmPassword: password.trim() })).toEqual([
      ['confirmPassword', 'The passwords do not match'],
    ]);
  });

  it.each([8, 200])('accepts a password of %i characters', (length) => {
    const password = 'x'.repeat(length);
    expect(errors({ password, confirmPassword: password })).toBeUndefined();
  });

  it.each([
    [7, 'Use at least 8 characters'],
    [201, 'This password is too long'],
  ])('rejects a password of %i characters', (length, message) => {
    const password = 'x'.repeat(length);
    expect(errors({ password, confirmPassword: password })).toEqual([['password', message]]);
  });

  it('reports an invalid email and different passwords together', () => {
    expect(errors({ email: 'asha', confirmPassword: 'something else' })).toEqual([
      ['email', 'Enter a valid email address'],
      ['confirmPassword', 'The passwords do not match'],
    ]);
  });

  it('asks for every missing value', () => {
    expect(registerSchema.safeParse({}).error?.issues.map((issue) => issue.message)).toEqual([
      'Enter your name',
      'Enter your email',
      'Choose a password',
      'Enter the password again',
    ]);
  });
});
