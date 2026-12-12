import { HttpError, first } from './db.js';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function encodeBytes(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function decodeBytes(value) {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(base64 + '='.repeat((4 - base64.length % 4) % 4));
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}

async function hmacKey(secret) {
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
}

export async function signToken(user, secret, now = Date.now()) {
  if (!secret) throw new Error('JWT_SECRET is not configured');
  const header = encodeBytes(encoder.encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' })));
  const payload = encodeBytes(encoder.encode(JSON.stringify({
    id: user.id,
    iat: Math.floor(now / 1000),
    exp: Math.floor(now / 1000) + 8 * 60 * 60,
  })));
  const unsigned = `${header}.${payload}`;
  const signature = await crypto.subtle.sign('HMAC', await hmacKey(secret), encoder.encode(unsigned));
  return `${unsigned}.${encodeBytes(new Uint8Array(signature))}`;
}

export async function verifyToken(token, secret, now = Date.now()) {
  if (!secret || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const header = JSON.parse(decoder.decode(decodeBytes(parts[0])));
    const payload = JSON.parse(decoder.decode(decodeBytes(parts[1])));
    if (header.alg !== 'HS256' || !Number.isInteger(payload.id)) return null;
    const valid = await crypto.subtle.verify(
      'HMAC',
      await hmacKey(secret),
      decodeBytes(parts[2]),
      encoder.encode(`${parts[0]}.${parts[1]}`),
    );
    if (!valid || !Number.isFinite(payload.exp) || payload.exp <= Math.floor(now / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function authenticate(context, next, optional = false) {
  const header = context.req.header('Authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  const payload = await verifyToken(token, context.env.JWT_SECRET);
  const user = payload && await first(
    context.env.DB,
    'SELECT id,role FROM users WHERE id=?',
    payload.id,
  );
  if (!user && !optional) throw new HttpError(401, 'Authentication required');
  context.set('user', user || null);
  await next();
}

export const requireRole = (...roles) => async (context, next) => {
  const user = context.get('user');
  if (!roles.includes(user?.role)) throw new HttpError(403, 'Forbidden');
  await next();
};
