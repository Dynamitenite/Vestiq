import { argon2, randomBytes, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const argon2id = promisify(argon2);

// OWASP's recommended minimum for argon2id. Memory is in KiB, so this is 19 MiB per login.
const COST = { memory: 19456, passes: 2, parallelism: 1 };
const SALT_BYTES = 16;
const HASH_BYTES = 32;

/** The usual text form of an argon2id hash. It holds its own salt and cost. */
const FORMAT = /^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$([A-Za-z0-9+/]+)\$([A-Za-z0-9+/]+)$/;

/** Turns a password into the text stored in `users.password_hash`. It cannot be turned back. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const hash = await argon2id('argon2id', {
    message: password,
    nonce: salt,
    tagLength: HASH_BYTES,
    ...COST,
  });
  const cost = `m=${COST.memory},t=${COST.passes},p=${COST.parallelism}`;
  return `$argon2id$v=19$${cost}$${toText(salt)}$${toText(hash)}`;
}

/** Uses the cost saved in the hash, so old passwords still work after COST is raised. */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = FORMAT.exec(stored);
  if (!parts) return false;
  const [, memory, passes, parallelism, salt, hash] = parts as unknown as string[];
  const expected = Buffer.from(hash!, 'base64');
  const actual = await argon2id('argon2id', {
    message: password,
    nonce: Buffer.from(salt!, 'base64'),
    tagLength: expected.length,
    memory: Number(memory),
    passes: Number(passes),
    parallelism: Number(parallelism),
  });
  return timingSafeEqual(actual, expected);
}

// The format leaves out the "=" signs at the end.
const toText = (bytes: Buffer) => bytes.toString('base64').replaceAll('=', '');
