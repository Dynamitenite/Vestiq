import { describe, expect, it } from 'vitest';
import { loadEnv } from './env.js';

const valid = {
  DATABASE_URL: 'postgres://u:p@localhost:5432/db',
  SESSION_SECRET: 'x'.repeat(32),
};

describe('loadEnv', () => {
  it('accepts a valid environment and applies defaults', () => {
    const env = loadEnv(valid);
    expect(env.API_PORT).toBe(4000);
    expect(env.NODE_ENV).toBe('development');
  });

  it('converts port strings to numbers', () => {
    expect(loadEnv({ ...valid, API_PORT: '5000' }).API_PORT).toBe(5000);
  });

  it('keeps only the origin of WEB_ORIGIN, as browsers send it', () => {
    const env = loadEnv({ ...valid, WEB_ORIGIN: 'https://shop.example.com/' });
    expect(env.WEB_ORIGIN).toBe('https://shop.example.com');
  });

  it('names the missing DATABASE_URL in the error', () => {
    expect(() => loadEnv({ SESSION_SECRET: valid.SESSION_SECRET })).toThrow(/DATABASE_URL/);
  });

  it('lists every bad key, not only the first', () => {
    expect(() => loadEnv({})).toThrow(/DATABASE_URL[\s\S]*SESSION_SECRET/);
  });
});
