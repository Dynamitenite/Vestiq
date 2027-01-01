import { z } from 'zod';
import { DEMO_RETAILER_ID } from './demo.js';

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\//, 'must start with postgres:// or postgresql://'),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  API_URL: z.url().default('http://localhost:4000'),
  // The address people type in the browser. Changes sent from any other website are refused.
  WEB_ORIGIN: z
    .url()
    .default('http://localhost:3000')
    .transform((url) => new URL(url).origin),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  SESSION_SECRET: z.string().min(32, 'must be at least 32 characters'),
  // Nobody has a session yet at login, so this says whose users may sign in here.
  DEFAULT_RETAILER_ID: z.uuid().default(DEMO_RETAILER_ID),
  GIT_SHA: z.string().optional(),
});

export type Env = z.infer<typeof envSchema>;

/** Validate settings. Throws one readable error listing every bad key, so the process stops at startup. */
export function loadEnv(source: Record<string, string | undefined> = process.env): Env {
  const result = envSchema.safeParse(source);
  if (result.success) return result.data;

  const lines = result.error.issues.map((i) => `  - ${i.path.join('.') || '(root)'}: ${i.message}`);
  throw new Error(`Invalid environment configuration:\n${lines.join('\n')}`);
}

/** The web app needs only the API address; it never sees database or session settings. */
export function loadWebEnv(source: Record<string, string | undefined> = process.env) {
  return envSchema.pick({ API_URL: true }).parse(source);
}
