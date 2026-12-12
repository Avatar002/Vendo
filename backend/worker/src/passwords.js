const HASH_ALGORITHM = 'pbkdf2-sha256';
const HASH_ITERATIONS = 600_000;
const SALT_BYTES = 16;
const HASH_BYTES = 32;
const MAX_PASSWORD_BYTES = 1024;
const encoder = new TextEncoder();

function encodeBytes(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function decodeBytes(value) {
  if (!/^[\w-]+$/.test(value)) return null;
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  try {
    const binary = atob(base64 + '='.repeat((4 - base64.length % 4) % 4));
    return Uint8Array.from(binary, char => char.charCodeAt(0));
  } catch {
    return null;
  }
}

async function derive(password, salt) {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits({
    name: 'PBKDF2',
    hash: 'SHA-256',
    salt,
    iterations: HASH_ITERATIONS,
  }, key, HASH_BYTES * 8);
  return new Uint8Array(bits);
}

export function isLegacyPasswordHash(passwordHash) {
  return typeof passwordHash === 'string' && /^\$2[aby]\$/.test(passwordHash);
}

export function isPasswordWithinByteLimit(password) {
  return typeof password === 'string'
    && encoder.encode(password).byteLength <= MAX_PASSWORD_BYTES;
}

export async function hashPassword(password) {
  if (!isPasswordWithinByteLimit(password)) {
    throw new TypeError('Password must be a string of at most 1024 UTF-8 bytes');
  }
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const hash = await derive(password, salt);
  return `${HASH_ALGORITHM}$${HASH_ITERATIONS}$${encodeBytes(salt)}$${encodeBytes(hash)}`;
}

export async function verifyPassword(password, passwordHash) {
  if (!isPasswordWithinByteLimit(password) || typeof passwordHash !== 'string') return false;
  const [algorithm, iterations, encodedSalt, encodedHash, extra] = passwordHash.split('$');
  if (algorithm !== HASH_ALGORITHM || iterations !== String(HASH_ITERATIONS) || extra !== undefined) {
    return false;
  }
  const salt = decodeBytes(encodedSalt);
  const expected = decodeBytes(encodedHash);
  if (salt?.length !== SALT_BYTES || expected?.length !== HASH_BYTES) return false;
  const actual = await derive(password, salt);
  let difference = 0;
  for (let index = 0; index < HASH_BYTES; index++) difference |= actual[index] ^ expected[index];
  return difference === 0;
}
