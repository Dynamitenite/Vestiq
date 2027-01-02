import { describe, expect, it } from 'vitest';
import { phoneSchema, profileSchema } from './profile.js';

const messages = (input: unknown) =>
  profileSchema.safeParse(input).error?.issues.map((issue) => issue.message);

describe('phoneSchema', () => {
  it.each([
    '9876543210',
    ' 98765 43210 ',
    '98765-43210',
    '09876543210',
    '919876543210',
    '+919876543210',
    '+91 (98765) 43210',
  ])('saves "%s" as +919876543210', (typed) => {
    expect(phoneSchema.parse(typed)).toBe('+919876543210');
  });

  it('keeps a number that itself starts with 91', () => {
    expect(phoneSchema.parse('9198765432')).toBe('+919198765432');
  });

  it.each(['', '   '])('turns an empty phone into null: "%s"', (typed) => {
    expect(phoneSchema.parse(typed)).toBeNull();
  });

  it.each(['98765 43210', ''])('accepts its own result again: "%s"', (typed) => {
    const saved = phoneSchema.parse(typed);
    expect(phoneSchema.parse(saved)).toBe(saved);
  });

  it.each([
    ['too short', '98765'],
    ['too long', '98765432101'],
    ['a first digit below 6', '5876543210'],
    ['a landline', '0422 2345678'],
    ['another country', '+1 415 555 2671'],
    ['letters', '98765abcde'],
    ['only separators', '--'],
  ])('rejects %s', (_name, typed) => {
    expect(phoneSchema.safeParse(typed).error?.issues.map((issue) => issue.message)).toEqual([
      'Enter a 10-digit Indian mobile number, for example 98765 43210',
    ]);
  });
});

describe('profileSchema', () => {
  it('cleans both values and drops everything else', () => {
    const input = { name: '  Asha Kumar ', phone: '98765 43210', role: 'ADMIN', id: 'other' };
    expect(profileSchema.parse(input)).toEqual({ name: 'Asha Kumar', phone: '+919876543210' });
  });

  it('needs both values, so a forgotten phone does not delete the saved one', () => {
    expect(messages({})).toEqual(['Enter your name', 'Enter a phone number, or leave it empty']);
  });

  it.each([
    ['an empty name', '', 'Enter your name'],
    ['a name of only spaces', '   ', 'Enter your name'],
    ['a very long name', 'x'.repeat(101), 'This name is too long'],
    ['a line break', 'Asha\nKumar', 'This name contains characters that are not allowed'],
    ['a zero byte', 'Asha\0', 'This name contains characters that are not allowed'],
  ])('rejects %s', (_name, name, message) => {
    expect(messages({ name, phone: '' })).toEqual([message]);
  });

  it('accepts names in other scripts', () => {
    expect(profileSchema.parse({ name: 'ஆஷா', phone: '' })).toEqual({ name: 'ஆஷா', phone: null });
  });
});
