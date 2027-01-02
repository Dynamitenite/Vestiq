import { createHmac, randomBytes } from 'node:crypto';

/** A random secret that fits in a cookie or a link. Give it to the user and store only its hash. */
export const createToken = (): string => randomBytes(32).toString('base64url');

/**
 * What the database stores instead of the token. `secret` is SESSION_SECRET.
 * The token is long and random, so a fast hash is safe here. Passwords need the slow one.
 */
export const hashToken = (token: string, secret: string): string =>
  createHmac('sha256', secret).update(token).digest('hex');
