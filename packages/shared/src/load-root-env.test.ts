import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { loadRootEnv } from './load-root-env.js';

const KEYS = ['SF_TEST_FROM_FILE', 'SF_TEST_ALREADY_SET'];
let tmp: string | undefined;

afterEach(() => {
  for (const k of KEYS) delete process.env[k];
  if (tmp) rmSync(tmp, { recursive: true, force: true });
  tmp = undefined;
});

describe('loadRootEnv', () => {
  it('loads the root .env from a nested folder without overriding existing values', () => {
    tmp = mkdtempSync(join(tmpdir(), 'sf-env-'));
    writeFileSync(join(tmp, 'pnpm-workspace.yaml'), 'packages: []\n');
    writeFileSync(join(tmp, '.env'), 'SF_TEST_FROM_FILE=file\nSF_TEST_ALREADY_SET=file\n');
    const nested = join(tmp, 'apps', 'api');
    mkdirSync(nested, { recursive: true });
    process.env.SF_TEST_ALREADY_SET = 'real';

    expect(loadRootEnv(nested)).toBe(join(tmp, '.env'));
    expect(process.env.SF_TEST_FROM_FILE).toBe('file');
    expect(process.env.SF_TEST_ALREADY_SET).toBe('real');
  });

  it('returns undefined when there is no .env', () => {
    tmp = mkdtempSync(join(tmpdir(), 'sf-env-'));
    writeFileSync(join(tmp, 'pnpm-workspace.yaml'), 'packages: []\n');
    expect(loadRootEnv(tmp)).toBeUndefined();
  });
});
