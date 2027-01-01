import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

/** Walk up from startDir to the folder that holds pnpm-workspace.yaml (the repo root). */
function findRepoRoot(startDir: string): string | undefined {
  let dir = resolve(startDir);
  for (;;) {
    if (existsSync(join(dir, 'pnpm-workspace.yaml'))) return dir;
    const parent = dirname(dir);
    if (parent === dir) return undefined;
    dir = parent;
  }
}

/**
 * Load the repo-root .env file into process.env.
 * Values already set in the real environment win over the file.
 * Returns the file path that was loaded, or undefined if there is none (e.g. in Kubernetes).
 */
export function loadRootEnv(startDir: string = process.cwd()): string | undefined {
  const root = findRepoRoot(startDir);
  if (!root) return undefined;
  const file = join(root, '.env');
  if (!existsSync(file)) return undefined;
  process.loadEnvFile(file);
  return file;
}
