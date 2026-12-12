import { Hono } from 'hono';
import { first, HttpError } from './db.js';
import { verifyToken } from './auth.js';
import { api, serveImage } from './api.js';
import { UserRealtimeSqlite } from './realtime.js';

const app = new Hono();
const startedAt = Date.now();

app.use('*', async (context, next) => {
  const origin = context.req.header('Origin');
  if (origin && origin === context.env.CORS_ORIGIN) {
    context.header('Access-Control-Allow-Origin', origin);
    context.header('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
    context.header('Access-Control-Allow-Headers', 'Authorization,Content-Type');
    context.header('Access-Control-Max-Age', '86400');
    context.header('Vary', 'Origin');
  }
  context.header('X-Content-Type-Options', 'nosniff');
  context.header('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (context.env.FORCE_HTTPS === 'true') {
    context.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  if (context.req.method === 'OPTIONS') return context.body(null, 204);
  if (context.env.FORCE_HTTPS === 'true' && new URL(context.req.url).protocol !== 'https:') {
    const url = new URL(context.req.url);
    url.protocol = 'https:';
    return context.redirect(url.toString(), 301);
  }
  await next();
});

app.use('/api/v1/*', async (context, next) => {
  const limiter = context.env.API_LIMITER;
  if (!limiter) throw new Error('API_LIMITER binding is missing');
  const key = context.req.header('CF-Connecting-IP') || 'unknown';
  if (!(await limiter.limit({ key })).success) return context.json({ error: 'Too many requests' }, 429);
  await next();
});

app.use('/api/v1/auth/*', async (context, next) => {
  const limiter = context.env.AUTH_LIMITER;
  if (!limiter) throw new Error('AUTH_LIMITER binding is missing');
  const key = context.req.header('CF-Connecting-IP') || 'unknown';
  if (!(await limiter.limit({ key })).success) return context.json({ error: 'Too many requests' }, 429);
  await next();
});

app.get('/api/health', async context => {
  await first(context.env.DB, 'SELECT 1');
  return context.json({ status: 'ok', uptime: Math.max(0, (Date.now() - startedAt) / 1000) });
});

app.get('/ws', async context => {
  if (context.req.header('Upgrade')?.toLowerCase() !== 'websocket') {
    return context.text('WebSocket upgrade required', 426);
  }
  const origin = context.req.header('Origin');
  if (origin && origin !== context.env.CORS_ORIGIN) {
    return context.text('WebSocket origin not allowed', 403);
  }
  const token = context.req.query('token');
  const payload = await verifyToken(token, context.env.JWT_SECRET);
  if (!payload) return context.json({ error: 'Authentication required' }, 401);
  const user = await first(context.env.DB, 'SELECT id FROM users WHERE id=?', payload.id);
  if (!user) return context.json({ error: 'Authentication required' }, 401);
  const id = context.env.REALTIME.idFromName(String(user.id));
  const url = new URL('https://realtime/connect');
  url.searchParams.set('userId', String(user.id));
  const request = new Request(url, context.req.raw);
  return context.env.REALTIME.get(id).fetch(request);
});

app.get('/uploads/*', serveImage);
app.route('/api/v1', api);

app.notFound(context => context.json({ error: 'Not found' }, 404));
app.onError((error, context) => {
  if (error instanceof HttpError) return context.json({ error: error.message }, error.status);
  console.error(JSON.stringify({
    event: 'request_failed',
    path: context.req.path,
    error: error instanceof Error ? error.message : 'Unknown error',
  }));
  return context.json({ error: 'Internal server error' }, 500);
});

export default app;
export { UserRealtimeSqlite };
