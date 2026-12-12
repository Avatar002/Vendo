import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const directory = dirname(fileURLToPath(import.meta.url));
const configPath = resolve(directory, '../wrangler.jsonc');
const config = JSON.parse(await readFile(configPath, 'utf8'));
const problems = [];

if (config.limits?.cpu_ms !== undefined) {
  problems.push('Remove limits.cpu_ms: Workers Free enforces its 10 ms CPU limit by default and rejects explicit CPU limit settings.');
}
if (!/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(config.d1_databases?.[0]?.database_id || '')
  || config.d1_databases[0].database_id === '00000000-0000-0000-0000-000000000000') {
  problems.push('Replace the D1 database_id placeholder with the UUID from the D1 dashboard.');
}
if (!config.r2_buckets?.[0]?.bucket_name
  || config.r2_buckets[0].bucket_name.includes('placeholder')) {
  problems.push('Replace the R2 bucket_name placeholder with your existing bucket name.');
}
try {
  const origin = new URL(config.vars?.CORS_ORIGIN);
  if (origin.protocol !== 'https:' || origin.origin !== config.vars.CORS_ORIGIN) {
    problems.push('Set CORS_ORIGIN to the exact HTTPS frontend origin with no path or trailing slash.');
  }
  if (origin.hostname.includes('replace')) {
    problems.push('Replace the CORS_ORIGIN hostname with your Cloudflare Pages production hostname.');
  }
} catch {
  problems.push('Set CORS_ORIGIN to a valid HTTPS frontend origin.');
}
if (Object.hasOwn(config.vars || {}, 'JWT_SECRET')) {
  problems.push('Remove JWT_SECRET from wrangler vars; set it with `npx wrangler secret put JWT_SECRET`.');
}
const viteVars = Object.keys(config.vars || {}).filter(name => name.startsWith('VITE_'));
if (viteVars.length) {
  problems.push(`Remove frontend-only variables from Worker vars: ${viteVars.join(', ')}.`);
}
if (config.migrations?.length) {
  problems.push('Use the declared Durable Object exports lifecycle; do not combine exports with legacy migrations.');
}
const realtimeBinding = config.durable_objects?.bindings?.find(binding => binding.name === 'REALTIME');
if (realtimeBinding?.class_name !== 'UserRealtimeSqlite') {
  problems.push('Bind REALTIME to the SQLite-backed UserRealtimeSqlite class.');
}
if (config.exports?.UserRealtime?.state !== 'deleted') {
  problems.push('Retire the old KV-backed UserRealtime namespace before provisioning the SQLite class.');
}
if (config.exports?.UserRealtimeSqlite?.type !== 'durable-object'
  || config.exports.UserRealtimeSqlite.storage !== 'sqlite') {
  problems.push('Declare UserRealtimeSqlite as a SQLite-backed Durable Object export.');
}

if (problems.length) {
  console.error('Worker deployment configuration is incomplete:');
  for (const problem of problems) console.error(`- ${problem}`);
  process.exitCode = 1;
} else {
  console.log('Worker deployment configuration passed validation.');
}
