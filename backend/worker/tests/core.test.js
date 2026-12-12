import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  equalValue,
  imageExtension,
  normalizePhone,
  parseProfile,
  summarizeTrust,
  toEgp,
} from '../src/db.js';
import { signToken, verifyToken } from '../src/auth.js';
import {
  hashPassword,
  isLegacyPasswordHash,
  isPasswordWithinByteLimit,
  verifyPassword,
} from '../src/passwords.js';

test('Worker D1 migrations match the existing SQLite schema migrations', async () => {
  const directory = dirname(fileURLToPath(import.meta.url));
  const workerMigrations = resolve(directory, '../migrations');
  const existingMigrations = resolve(directory, '../../src/db/migrations');
  const sourceFiles = (await readdir(existingMigrations)).filter(file => file.endsWith('.sql')).sort();
  const workerFiles = (await readdir(workerMigrations)).filter(file => file.endsWith('.sql')).sort();
  assert.equal(workerFiles.length, sourceFiles.length);
  for (const source of sourceFiles) {
    const match = source.match(/^(\d{3})_(.+\.sql)$/);
    assert.ok(match, `Unexpected existing migration name: ${source}`);
    const worker = `0${match[1]}_${match[2]}`;
    assert.ok(workerFiles.includes(worker), `Missing Worker migration: ${worker}`);
    assert.equal(
      await readFile(resolve(workerMigrations, worker), 'utf8'),
      await readFile(resolve(existingMigrations, source), 'utf8'),
      `Worker migration differs from ${source}`,
    );
  }
});

test('Worker Durable Object migration retires the legacy namespace and provisions SQLite', async () => {
  const directory = dirname(fileURLToPath(import.meta.url));
  const config = JSON.parse(await readFile(resolve(directory, '../wrangler.jsonc'), 'utf8'));
  assert.equal(config.limits?.cpu_ms, undefined);
  assert.equal(config.vars.CORS_ORIGIN, 'https://vendo.omaralikg08.workers.dev');
  assert.equal(Object.keys(config.vars).some(name => name.startsWith('VITE_')), false);
  assert.equal(config.durable_objects.bindings.find(binding => binding.name === 'REALTIME')?.class_name, 'UserRealtimeSqlite');
  assert.equal(config.exports.UserRealtime.state, 'deleted');
  assert.deepEqual(config.exports.UserRealtimeSqlite, {
    type: 'durable-object',
    storage: 'sqlite',
  });
  assert.equal(config.migrations, undefined);
});

test('Worker JWTs are verifiable and expire after eight hours', async () => {
  const issuedAt = Date.UTC(2026, 0, 1);
  const token = await signToken({ id: 17 }, 'test-secret', issuedAt);
  assert.equal((await verifyToken(token, 'test-secret', issuedAt))?.id, 17);
  assert.equal(await verifyToken(token, 'different-secret', issuedAt), null);
  assert.equal(await verifyToken(token, 'test-secret', issuedAt + 8 * 60 * 60 * 1000), null);
  assert.equal(await verifyToken(`${token.slice(0, -1)}x`, 'test-secret', issuedAt), null);
});

test('Worker passwords use salted PBKDF2 hashes and reject legacy bcrypt hashes', async () => {
  const firstHash = await hashPassword('Password123!');
  const secondHash = await hashPassword('Password123!');
  assert.match(firstHash, /^pbkdf2-sha256\$600000\$/);
  assert.notEqual(firstHash, secondHash);
  assert.equal(await verifyPassword('Password123!', firstHash), true);
  assert.equal(await verifyPassword('WrongPassword123!', firstHash), false);
  assert.equal(await verifyPassword('Password123!', '$2b$10$legacy'), false);
  assert.equal(isLegacyPasswordHash('$2b$10$legacy'), true);
  assert.equal(isLegacyPasswordHash(firstHash), false);
  assert.equal(isPasswordWithinByteLimit('x'.repeat(1024)), true);
  assert.equal(isPasswordWithinByteLimit('x'.repeat(1025)), false);
});

test('image detection accepts JPEG, PNG and WebP signatures only', () => {
  assert.equal(imageExtension(Uint8Array.from([0xff, 0xd8, 0xff, 0x00])), '.jpg');
  assert.equal(
    imageExtension(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00])),
    '.png',
  );
  assert.equal(
    imageExtension(Uint8Array.from([...Buffer.from('RIFF'), 0, 0, 0, 0, ...Buffer.from('WEBP'), 0])),
    '.webp',
  );
  assert.equal(imageExtension(Uint8Array.from([0x00, 0x01, 0x02, 0x03])), null);
});

test('profile validation keeps phone normalization and required-field behavior', async () => {
  const profile = await parseProfile({
    name: '  Sam  ',
    phone: '010 1234 5678',
    governorate: 'Cairo',
    show_phone: true,
  }, ['name', 'phone', 'governorate']);
  assert.deepEqual(profile, {
    name: 'Sam',
    phone: '+201012345678',
    governorate: 'Cairo',
    show_phone: 1,
  });
  await assert.rejects(
    parseProfile({ name: 'Sam', phone: '+1', governorate: 'Cairo' }, ['name', 'phone', 'governorate']),
    /valid phone number/,
  );
});

test('phone normalization preserves supported Egyptian and international formats', () => {
  assert.equal(normalizePhone('0020 101 234 5678'), '+201012345678');
  assert.equal(normalizePhone('+14155552671'), '+14155552671');
  assert.equal(normalizePhone('not a phone'), null);
});

test('currency conversion and swap tolerance match the existing API rules', () => {
  assert.equal(toEgp(2, 'USD', { USD_TO_EGP: '50' }), 100);
  assert.equal(toEgp(2, 'EGP', { USD_TO_EGP: '50' }), 2);
  assert.equal(equalValue(100, 105), true);
  assert.equal(equalValue(100, 106), false);
});

test('trust scoring retains the established cold-start and badge policy', () => {
  assert.deepEqual(summarizeTrust(0, 0), {
    count: 0,
    average: null,
    score: 70,
    badge: 'New',
  });
  assert.equal(summarizeTrust(5, 25).badge, 'Trusted');
});
