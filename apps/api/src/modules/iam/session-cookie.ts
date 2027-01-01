import type { Env } from '@vestiq/shared';
import { SESSION_DAYS } from './session.service.js';

export const SESSION_COOKIE = 'vestiq_session';

/** The parts of the Fastify request and reply that deal with cookies. */
export interface CookieRequest {
  cookies: Record<string, string | undefined>;
}
export interface CookieReply {
  setCookie(name: string, value: string, options: object): unknown;
  clearCookie(name: string, options: object): unknown;
}

export const sessionCookieOptions = (env: Env) => ({
  httpOnly: true, // JavaScript on the page cannot read it
  sameSite: 'lax', // other websites cannot send it with their forms
  secure: env.NODE_ENV === 'production', // only over HTTPS; local development has none
  path: '/',
  maxAge: SESSION_DAYS * 24 * 60 * 60,
});
