import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import {
  all,
  changed,
  first,
  HttpError,
  imageContentType,
  imageExtension,
  insertedId,
  pageMeta,
  paginate,
  parseProfile,
  randomId,
  run,
  summarizeTrust,
  toEgp,
  equalValue,
} from './db.js';
import { authenticate, requireRole, signToken } from './auth.js';
import { hashPassword, isLegacyPasswordHash, isPasswordWithinByteLimit, verifyPassword } from './passwords.js';
import { createNotification } from './realtime.js';

const api = new Hono();
const signedIn = (context, next) => authenticate(context, next);
const optionalSignIn = (context, next) => authenticate(context, next, true);
const roles = (...allowed) => requireRole(...allowed);

async function requestBody(context) {
  const maximumBytes = 100 * 1024;
  const contentLength = Number(context.req.header('Content-Length') || 0);
  if (contentLength > maximumBytes) throw new HttpError(413, 'Request body is too large');
  const reader = context.req.raw.body?.getReader();
  if (!reader) throw new HttpError(400, 'A JSON request body is required');
  const chunks = [];
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > maximumBytes) {
        await reader.cancel();
        throw new HttpError(413, 'Request body is too large');
      }
      chunks.push(value);
    }
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(400, 'A JSON request body is required');
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  let body;
  try {
    body = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new HttpError(400, 'A valid JSON request body is required');
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'A JSON object is required');
  }
  return body;
}

async function ownUser(db, id) {
  const user = await first(
    db,
    'SELECT id,email,name,role,phone,governorate,city_area,bio,show_phone FROM users WHERE id=?',
    id,
  );
  return user && { ...user, show_phone: user.show_phone === 1 };
}

async function trustFor(db, userIds) {
  const ids = [...new Set(userIds)];
  const trust = new Map(ids.map(id => [id, summarizeTrust(0, 0)]));
  if (!ids.length) return trust;
  const rows = await all(
    db,
    `SELECT reviewee_id id,COUNT(*) c,SUM(rating) s FROM reviews
     WHERE reviewee_id IN (${ids.map(() => '?').join(',')}) GROUP BY reviewee_id`,
    ...ids,
  );
  for (const row of rows) trust.set(row.id, summarizeTrust(row.c, row.s));
  return trust;
}

async function withImages(db, rows, withSellerTrust = false) {
  if (!rows.length) return rows;
  const images = await all(
    db,
    `SELECT listing_id,url FROM listing_images WHERE listing_id IN (${rows.map(() => '?').join(',')}) ORDER BY id`,
    ...rows.map(row => row.id),
  );
  const trust = withSellerTrust ? await trustFor(db, rows.map(row => row.seller_id)) : null;
  return rows.map(row => ({
    ...row,
    images: images.filter(image => image.listing_id === row.id).map(image => image.url),
    ...(trust && { seller_trust: trust.get(row.seller_id) }),
  }));
}

async function getListing(db, id, { any = false } = {}) {
  const row = await first(
    db,
    'SELECT l.*,u.name seller_name FROM listings l JOIN users u ON u.id=l.seller_id WHERE l.id=?',
    id,
  );
  if (!row || (!any && ['hidden', 'pending', 'rejected', 'removed'].includes(row.status))) {
    throw new HttpError(404, 'Listing not found');
  }
  return (await withImages(db, [row], true))[0];
}

async function audit(db, actorId, action, entityType, entityId, details = null) {
  await run(
    db,
    'INSERT INTO audit_logs(actor_id,action,entity_type,entity_id,details) VALUES(?,?,?,?,?)',
    actorId,
    action,
    entityType,
    entityId,
    details && JSON.stringify(details),
  );
}

function listingValidators(db) {
  const validators = {
    title: value => typeof value === 'string' && value.trim() !== '',
    description: value => typeof value === 'string' && value.trim() !== '',
    condition: value => typeof value === 'string' && value.trim() !== '',
    governorate: value => typeof value === 'string' && value.trim() !== '',
    mode: value => ['sell', 'swap'].includes(value),
    currency: value => ['EGP', 'USD'].includes(value),
    price: value => Number(value) > 0,
    category_id: async value => !!await first(db, 'SELECT 1 FROM categories WHERE id=?', value),
    trade_details: value => value === undefined || value === null
      || (typeof value === 'string' && value.length <= 1000),
    trade_value: value => value === undefined || value === null || Number(value) >= 0,
  };
  return validators;
}

async function cleanListing(db, body, keys) {
  const out = {};
  const validators = listingValidators(db);
  for (const key of keys) {
    const valid = await validators[key](body[key]);
    if (!valid) throw new HttpError(400, `Invalid ${key}`);
    out[key] = key === 'price' || key === 'trade_value'
      ? Number(body[key]) || 0
      : typeof body[key] === 'string' ? body[key].trim() : body[key];
  }
  return out;
}

async function createReport(db, reporterId, body) {
  const { target_type: type, target_id: targetId, reason } = body;
  if (!['listing', 'user'].includes(type)) throw new HttpError(400, 'Target type must be listing or user');
  if (typeof reason !== 'string' || reason.trim().length < 5 || reason.length > 500) {
    throw new HttpError(400, 'Reason must be 5 to 500 characters');
  }
  const target = type === 'listing'
    ? await first(db, 'SELECT seller_id owner FROM listings WHERE id=?', targetId)
    : await first(db, 'SELECT id owner FROM users WHERE id=?', targetId);
  if (!target) throw new HttpError(404, 'Report target not found');
  if (target.owner === reporterId) throw new HttpError(400, 'You cannot report yourself or your own listing');
  const column = type === 'listing' ? 'listing_id' : 'user_id';
  if (await first(
    db,
    `SELECT 1 FROM reports WHERE reporter_id=? AND ${column}=? AND status='open'`,
    reporterId,
    targetId,
  )) throw new HttpError(409, 'You already have an open report on this target');
  const result = await run(
    db,
    `INSERT INTO reports(reporter_id,${column},reason) VALUES(?,?,?)`,
    reporterId,
    targetId,
    reason.trim(),
  );
  return first(db, 'SELECT * FROM reports WHERE id=?', insertedId(result));
}

async function offerParticipant(db, offerId, userId) {
  const offer = await first(
    db,
    'SELECT o.*,l.seller_id FROM offers o JOIN listings l ON l.id=o.listing_id WHERE o.id=?',
    offerId,
  );
  if (!offer) throw new HttpError(404, 'Offer not found');
  if (offer.buyer_id !== userId && offer.seller_id !== userId) throw new HttpError(403, 'Forbidden');
  return offer;
}

async function sendOffer(context, listingId, body) {
  const { DB: db } = context.env;
  const user = context.get('user');
  const listing = await first(db, "SELECT * FROM listings WHERE id=? AND status='active'", listingId);
  if (!listing) throw new HttpError(404, 'Listing not found');
  if (listing.seller_id === user.id) throw new HttpError(400, 'Cannot make an offer on your own listing');
  let amount = null;
  let swapId = null;
  if (body.type === 'cash') {
    amount = Number(body.amount);
    if (!(amount > 0)) throw new HttpError(400, 'Offer amount must be positive');
  } else if (body.type === 'swap') {
    const swap = await first(
      db,
      "SELECT * FROM listings WHERE id=? AND seller_id=? AND status='active'",
      body.swap_listing_id,
      user.id,
    );
    if (!swap) throw new HttpError(400, 'Swap listing must be one of your active listings');
    if (!equalValue(swap.price_egp, listing.price_egp)) {
      throw new HttpError(422, 'Swap items must be of equal value');
    }
    swapId = swap.id;
  } else {
    throw new HttpError(400, 'Offer type must be cash or swap');
  }
  const result = await run(
    db,
    'INSERT INTO offers(listing_id,buyer_id,type,amount,swap_listing_id) VALUES(?,?,?,?,?)',
    listing.id,
    user.id,
    body.type,
    amount && toEgp(amount, body.currency || 'EGP', context.env),
    swapId,
  );
  const id = insertedId(result);
  await createNotification(
    context.env,
    listing.seller_id,
    'offer',
    `New ${body.type === 'swap' ? 'swap proposal' : 'cash offer'} on "${listing.title}"`,
    id,
  );
  return first(db, 'SELECT * FROM offers WHERE id=?', id);
}

api.post('/auth/register', async context => {
  const body = await requestBody(context);
  const { email, password } = body;
  if (typeof email !== 'string' || !/^\S+@\S+\.\S+$/.test(email)
    || typeof password !== 'string' || password.length < 8 || !isPasswordWithinByteLimit(password)) {
    throw new HttpError(400, 'A valid email and a password of at least 8 characters and at most 1024 UTF-8 bytes are required');
  }
  const profile = await parseProfile(body, ['name', 'phone', 'governorate']);
  if (await first(context.env.DB, 'SELECT 1 FROM users WHERE email=?', email)) {
    throw new HttpError(409, 'Email already registered');
  }
  const result = await run(
    context.env.DB,
    'INSERT INTO users(email,password_hash,name,phone,governorate,city_area,bio,show_phone) VALUES(?,?,?,?,?,?,?,?)',
    email,
    await hashPassword(password),
    profile.name,
    profile.phone,
    profile.governorate,
    profile.city_area ?? null,
    profile.bio ?? null,
    profile.show_phone ?? 0,
  );
  const user = await ownUser(context.env.DB, insertedId(result));
  return context.json({ token: await signToken(user, context.env.JWT_SECRET), user }, 201);
});

api.post('/auth/login', async context => {
  const body = await requestBody(context);
  const row = typeof body.email === 'string'
    ? await first(context.env.DB, 'SELECT id,password_hash FROM users WHERE email=?', body.email)
    : null;
  if (row && isLegacyPasswordHash(row.password_hash)) {
    throw new HttpError(409, 'This account needs a password reset before it can sign in to the Cloudflare deployment');
  }
  if (!row || !await verifyPassword(body.password, row.password_hash)) {
    throw new HttpError(401, 'Invalid credentials');
  }
  const user = await ownUser(context.env.DB, row.id);
  return context.json({ token: await signToken(row, context.env.JWT_SECRET), user });
});

api.get('/categories', async context => context.json(
  await all(context.env.DB, 'SELECT * FROM categories ORDER BY name'),
));

api.get('/users/me', signedIn, async context => context.json(
  await ownUser(context.env.DB, context.get('user').id),
));

api.patch('/users/me', signedIn, async context => {
  const db = context.env.DB;
  const userId = context.get('user').id;
  const updates = await parseProfile(await requestBody(context));
  const columns = Object.keys(updates);
  if (!columns.length) throw new HttpError(400, 'No changes provided');
  const prior = await first(db, 'SELECT phone FROM users WHERE id=?', userId);
  const phone = Object.hasOwn(updates, 'phone') ? updates.phone : prior.phone;
  if (updates.show_phone === 1 && !phone) throw new HttpError(400, 'Add a phone number before sharing it');
  if (!phone) updates.show_phone = 0;
  const fields = Object.keys(updates);
  await run(
    db,
    `UPDATE users SET ${fields.map(column => `${column}=?`).join(',')} WHERE id=?`,
    ...fields.map(column => updates[column]),
    userId,
  );
  return context.json(await ownUser(db, userId));
});

api.get('/users/:id', optionalSignIn, async context => {
  const db = context.env.DB;
  const userId = Number(context.req.param('id'));
  const row = await first(
    db,
    'SELECT id,name,created_at,phone,governorate,city_area,bio,show_phone FROM users WHERE id=?',
    userId,
  );
  if (!row) throw new HttpError(404, 'User not found');
  const viewer = context.get('user');
  const sharedDeal = viewer && await first(
    db,
    `SELECT 1 FROM offers o JOIN listings l ON l.id=o.listing_id
     WHERE o.status='accepted' AND ((o.buyer_id=? AND l.seller_id=?) OR (o.buyer_id=? AND l.seller_id=?))`,
    viewer.id,
    userId,
    userId,
    viewer.id,
  );
  const trust = await trustFor(db, [userId]);
  const reviews = await all(
    db,
    `SELECT r.id,r.rating,r.body,u.name reviewer_name FROM reviews r
     JOIN users u ON u.id=r.reviewer_id WHERE r.reviewee_id=? ORDER BY r.id DESC LIMIT 20`,
    userId,
  );
  return context.json({
    id: row.id,
    name: row.name,
    created_at: row.created_at,
    governorate: row.governorate,
    city_area: row.city_area,
    bio: row.bio,
    phone: row.show_phone === 1 || viewer?.id === userId || sharedDeal ? row.phone : null,
    trust: trust.get(userId),
    reviews,
  });
});

api.get('/listings/mine', signedIn, async context => {
  const db = context.env.DB;
  const userId = context.get('user').id;
  const { page, limit, offset } = paginate(context.req.query());
  const totalRow = await first(
    db,
    "SELECT COUNT(*) c FROM listings WHERE seller_id=? AND status!='removed'",
    userId,
  );
  const items = await all(
    db,
    "SELECT * FROM listings WHERE seller_id=? AND status!='removed' ORDER BY id DESC LIMIT ? OFFSET ?",
    userId,
    limit,
    offset,
  );
  const summary = {
    total: totalRow.c,
    active: (await first(db, "SELECT COUNT(*) c FROM listings WHERE seller_id=? AND status='active'", userId)).c,
    sold: (await first(db, "SELECT COUNT(*) c FROM listings WHERE seller_id=? AND status IN('sold','traded')", userId)).c,
    trading: (await first(db, "SELECT COUNT(*) c FROM listings WHERE seller_id=? AND mode='swap' AND status!='removed'", userId)).c,
  };
  return context.json({
    items: await withImages(db, items),
    summary,
    ...pageMeta(page, limit, totalRow.c),
  });
});

api.get('/listings', async context => {
  const db = context.env.DB;
  const query = context.req.query();
  const where = ["status='active'"];
  const values = [];
  if (query.q) {
    where.push('(title LIKE ? OR description LIKE ?)');
    values.push(`%${query.q}%`, `%${query.q}%`);
  }
  for (const field of ['category_id', 'mode', 'governorate', 'condition', 'seller_id']) {
    if (query[field]) {
      where.push(`${field}=?`);
      values.push(query[field]);
    }
  }
  if (query.min_price) {
    where.push('price_egp>=?');
    values.push(Number(query.min_price));
  }
  if (query.max_price) {
    where.push('price_egp<=?');
    values.push(Number(query.max_price));
  }
  const { page, limit, offset } = paginate(query);
  const clause = where.join(' AND ');
  const total = (await first(db, `SELECT COUNT(*) c FROM listings WHERE ${clause}`, ...values)).c;
  const sorts = {
    newest: 'featured DESC,created_at DESC,id DESC',
    price_asc: 'price_egp ASC',
    price_desc: 'price_egp DESC',
  };
  const rows = await all(
    db,
    `SELECT * FROM listings WHERE ${clause} ORDER BY ${sorts[query.sort] || sorts.newest} LIMIT ? OFFSET ?`,
    ...values,
    limit,
    offset,
  );
  return context.json({
    items: await withImages(db, rows, true),
    ...pageMeta(page, limit, total),
  });
});

api.get('/listings/:id', async context => context.json(
  await getListing(context.env.DB, Number(context.req.param('id'))),
));

api.post('/listings', signedIn, async context => {
  const db = context.env.DB;
  const body = await requestBody(context);
  const keys = ['title', 'description', 'condition', 'governorate', 'mode', 'currency', 'price', 'category_id'];
  const listing = await cleanListing(db, body, keys);
  if (!await first(db, 'SELECT 1 FROM categories WHERE id=?', listing.category_id)) {
    throw new HttpError(400, 'Invalid category_id');
  }
  const extras = await cleanListing(db, body, ['trade_details', 'trade_value'].filter(key => key in body));
  const merged = { ...listing, ...extras };
  const result = await run(
    db,
    `INSERT INTO listings(seller_id,category_id,title,description,condition,governorate,mode,price,currency,price_egp,trade_details,trade_value)
     VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`,
    context.get('user').id,
    merged.category_id,
    merged.title,
    merged.description,
    merged.condition,
    merged.governorate,
    merged.mode,
    merged.price,
    merged.currency,
    toEgp(merged.price, merged.currency, context.env),
    merged.trade_details ?? null,
    merged.trade_value ?? 0,
  );
  return context.json(await getListing(db, insertedId(result)), 201);
});

api.patch('/listings/:id', signedIn, async context => {
  const db = context.env.DB;
  const id = Number(context.req.param('id'));
  const body = await requestBody(context);
  const row = await first(db, 'SELECT * FROM listings WHERE id=?', id);
  if (!row || row.status === 'removed') throw new HttpError(404, 'Listing not found');
  if (row.seller_id !== context.get('user').id) throw new HttpError(403, 'Forbidden');
  if (row.status !== 'active') throw new HttpError(409, 'Only active listings can be edited');
  const fields = [
    'title', 'description', 'condition', 'governorate', 'mode', 'currency', 'price',
    'category_id', 'trade_details', 'trade_value',
  ]
    .filter(key => Object.hasOwn(body, key));
  if (!fields.length) throw new HttpError(400, 'No changes provided');
  const updates = await cleanListing(db, body, fields);
  if (Object.hasOwn(updates, 'category_id')
    && !await first(db, 'SELECT 1 FROM categories WHERE id=?', updates.category_id)) {
    throw new HttpError(400, 'Invalid category_id');
  }
  const merged = { ...row, ...updates };
  updates.price_egp = toEgp(merged.price, merged.currency, context.env);
  const updateColumns = Object.keys(updates);
  await run(
    db,
    `UPDATE listings SET ${updateColumns.map(column => `${column}=?`).join(',')} WHERE id=?`,
    ...updateColumns.map(column => updates[column]),
    id,
  );
  return context.json(await getListing(db, id));
});

api.delete('/listings/:id', signedIn, async context => {
  const db = context.env.DB;
  const id = Number(context.req.param('id'));
  const user = context.get('user');
  const row = await first(db, 'SELECT * FROM listings WHERE id=?', id);
  if (!row) throw new HttpError(404, 'Listing not found');
  if (row.seller_id !== user.id && !['staff', 'admin'].includes(user.role)) {
    throw new HttpError(403, 'Forbidden');
  }
  if (row.status === 'removed') throw new HttpError(404, 'Listing not found');
  await run(db, "UPDATE listings SET status='removed' WHERE id=?", id);
  await audit(db, user.id, 'listing.delete', 'listing', id, { from: row.status });
  return context.body(null, 204);
});

api.patch('/listings/:id/featured', signedIn, roles('admin', 'staff'), async context => {
  const db = context.env.DB;
  const id = Number(context.req.param('id'));
  const body = await requestBody(context);
  const result = await run(db, 'UPDATE listings SET featured=? WHERE id=?', body.featured ? 1 : 0, id);
  if (!changed(result)) throw new HttpError(404, 'Listing not found');
  return context.json(await getListing(db, id, { any: true }));
});

api.post(
  '/listings/:id/images',
  signedIn,
  bodyLimit({
    maxSize: 11 * 1024 * 1024,
    onError: context => context.json({ error: 'Image upload is too large' }, 413),
  }),
  async context => {
  const db = context.env.DB;
  const id = Number(context.req.param('id'));
  const user = context.get('user');
  const listing = await first(db, 'SELECT * FROM listings WHERE id=?', id);
  if (!listing) throw new HttpError(404, 'Listing not found');
  if (listing.seller_id !== user.id && !['staff', 'admin'].includes(user.role)) {
    throw new HttpError(403, 'Forbidden');
  }
  const maxBytes = Number(context.env.MAX_IMAGE_BYTES || 2097152);
  const maxImages = Number(context.env.MAX_IMAGES || 5);
  const length = Number(context.req.header('Content-Length') || 0);
  if (length > maxBytes * maxImages + 65536) throw new HttpError(413, 'Image upload is too large');
  let form;
  try {
    form = await context.req.formData();
  } catch {
    throw new HttpError(400, 'Invalid image upload');
  }
  const files = form.getAll('images').filter(value => value instanceof File && value.size > 0);
  if (!files.length) throw new HttpError(400, 'No images provided');
  const existing = (await first(db, 'SELECT COUNT(*) c FROM listing_images WHERE listing_id=?', id)).c;
  if (existing + files.length > maxImages) {
    throw new HttpError(400, `A listing can have at most ${maxImages} images`);
  }
  const uploads = [];
  for (const file of files) {
    if (file.size > maxBytes) throw new HttpError(413, 'Image exceeds the maximum file size');
    const bytes = new Uint8Array(await file.arrayBuffer());
    const extension = imageExtension(bytes);
    if (!extension) throw new HttpError(400, 'Only JPEG, PNG and WebP images are allowed');
    const key = `${id}/${randomId()}${extension}`;
    await context.env.BUCKET.put(key, bytes, {
      httpMetadata: { contentType: imageContentType(extension) },
    });
    const url = `/uploads/${key}`;
    try {
      await run(db, 'INSERT INTO listing_images(listing_id,url) VALUES(?,?)', id, url);
    } catch (error) {
      await context.env.BUCKET.delete(key);
      throw error;
    }
    uploads.push(url);
  }
    return context.json({ images: uploads }, 201);
  },
);

api.post('/listings/:id/offers', signedIn, async context => {
  const offer = await sendOffer(
    context,
    Number(context.req.param('id')),
    await requestBody(context),
  );
  return context.json(offer, 201);
});

api.patch('/listings/:id/offers/:offerId', signedIn, async context => {
  const db = context.env.DB;
  const offerId = Number(context.req.param('offerId'));
  const listingId = Number(context.req.param('id'));
  const offer = await first(
    db,
    `SELECT o.*,l.seller_id,l.title,l.status listing_status
     FROM offers o JOIN listings l ON l.id=o.listing_id WHERE o.id=? AND o.listing_id=?`,
    offerId,
    listingId,
  );
  if (!offer) throw new HttpError(404, 'Offer not found');
  const userId = context.get('user').id;
  const body = await requestBody(context);
  const allowed = userId === offer.seller_id ? ['accepted', 'rejected']
    : userId === offer.buyer_id ? ['cancelled'] : null;
  if (!allowed) throw new HttpError(403, 'Forbidden');
  if (!allowed.includes(body.status)) throw new HttpError(400, 'Invalid status for your role');
  if (offer.status !== 'pending') throw new HttpError(409, 'Offer already resolved');
  if (body.status === 'accepted' && offer.listing_status !== 'active') {
    throw new HttpError(409, 'Listing is no longer available');
  }
  if (body.status === 'accepted' && offer.swap_listing_id
    && !await first(db, "SELECT 1 FROM listings WHERE id=? AND status='active'", offer.swap_listing_id)) {
    throw new HttpError(409, 'Swap listing is no longer available');
  }
  const statements = [
    db.prepare(
      `UPDATE offers SET status=? WHERE id=? AND status='pending'
       ${body.status === 'accepted'
    ? "AND EXISTS (SELECT 1 FROM listings WHERE id=offers.listing_id AND status='active') AND (swap_listing_id IS NULL OR EXISTS (SELECT 1 FROM listings WHERE id=offers.swap_listing_id AND status='active'))"
    : ''}`,
    ).bind(body.status, offer.id),
  ];
  if (body.status === 'accepted') {
    statements.push(db.prepare(
      `UPDATE listings SET status='sold'
       WHERE (id=? OR id=(SELECT swap_listing_id FROM offers WHERE id=? AND status='accepted'))
       AND EXISTS (SELECT 1 FROM offers WHERE id=? AND status='accepted')`,
    ).bind(offer.listing_id, offer.id, offer.id));
    statements.push(db.prepare(
      `UPDATE offers SET status='rejected' WHERE listing_id=? AND id!=? AND status='pending'
       AND EXISTS (SELECT 1 FROM offers WHERE id=? AND status='accepted')`,
    ).bind(offer.listing_id, offer.id, offer.id));
  }
  const results = await db.batch(statements);
  if (!results[0].meta.changes) throw new HttpError(409, 'Offer or listing is no longer available');
  if (body.status === 'cancelled' || body.status === 'accepted' || body.status === 'rejected') {
    const recipient = body.status === 'cancelled' ? offer.seller_id : offer.buyer_id;
    await createNotification(
      context.env,
      recipient,
      'offer',
      `Offer on "${offer.title}" ${body.status}`,
      offer.id,
    );
  }
  return context.json(await first(db, 'SELECT * FROM offers WHERE id=?', offer.id));
});

api.get('/offers', signedIn, async context => {
  const userId = context.get('user').id;
  return context.json(await all(
    context.env.DB,
    `SELECT o.*,EXISTS(SELECT 1 FROM reviews r WHERE r.offer_id=o.id AND r.reviewer_id=?) reviewed,
     l.title listing_title,l.seller_id,l.price listing_price,l.currency listing_currency,
     b.name buyer_name,s.name seller_name,sl.title swap_title,
     CASE WHEN o.status='accepted' OR cu.show_phone=1 THEN cu.phone END contact_phone
     FROM offers o JOIN listings l ON l.id=o.listing_id
     JOIN users b ON b.id=o.buyer_id JOIN users s ON s.id=l.seller_id
     JOIN users cu ON cu.id=CASE WHEN o.buyer_id=? THEN l.seller_id ELSE o.buyer_id END
     LEFT JOIN listings sl ON sl.id=o.swap_listing_id
     WHERE o.buyer_id=? OR l.seller_id=? ORDER BY o.id DESC`,
    userId,
    userId,
    userId,
    userId,
  ));
});

api.get('/offers/:id/messages', signedIn, async context => {
  const db = context.env.DB;
  const offerId = Number(context.req.param('id'));
  await offerParticipant(db, offerId, context.get('user').id);
  return context.json(await all(
    db,
    `SELECT m.*,u.name sender_name FROM messages m JOIN users u ON u.id=m.sender_id
     WHERE m.offer_id=? ORDER BY m.id`,
    offerId,
  ));
});

api.post('/offers/:id/reviews', signedIn, async context => {
  const db = context.env.DB;
  const offerId = Number(context.req.param('id'));
  const userId = context.get('user').id;
  const offer = await offerParticipant(db, offerId, userId);
  if (offer.status !== 'accepted') throw new HttpError(409, 'Only accepted offers can be reviewed');
  const body = await requestBody(context);
  const rating = Number(body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new HttpError(400, 'Rating must be a whole number from 1 to 5');
  }
  if (body.body != null && (typeof body.body !== 'string' || body.body.length > 500)) {
    throw new HttpError(400, 'Review text must be at most 500 characters');
  }
  if (await first(db, 'SELECT 1 FROM reviews WHERE offer_id=? AND reviewer_id=?', offerId, userId)) {
    throw new HttpError(409, 'You already reviewed this offer');
  }
  const revieweeId = userId === offer.buyer_id ? offer.seller_id : offer.buyer_id;
  const result = await run(
    db,
    'INSERT INTO reviews(offer_id,reviewer_id,reviewee_id,rating,body) VALUES(?,?,?,?,?)',
    offerId,
    userId,
    revieweeId,
    rating,
    body.body?.trim() || null,
  );
  return context.json(
    await first(db, 'SELECT * FROM reviews WHERE id=?', insertedId(result)),
    201,
  );
});

api.get('/favorites', signedIn, async context => {
  const rows = await all(
    context.env.DB,
    `SELECT l.* FROM favorites f JOIN listings l ON l.id=f.listing_id
     WHERE f.user_id=? AND l.status='active' ORDER BY l.id DESC`,
    context.get('user').id,
  );
  return context.json(await withImages(context.env.DB, rows, true));
});

api.put('/favorites/:listingId', signedIn, async context => {
  const db = context.env.DB;
  const listingId = Number(context.req.param('listingId'));
  if (!await first(db, 'SELECT 1 FROM listings WHERE id=?', listingId)) {
    throw new HttpError(404, 'Listing not found');
  }
  await run(
    db,
    'INSERT OR IGNORE INTO favorites(user_id,listing_id) VALUES(?,?)',
    context.get('user').id,
    listingId,
  );
  return context.body(null, 204);
});

api.delete('/favorites/:listingId', signedIn, async context => {
  await run(
    context.env.DB,
    'DELETE FROM favorites WHERE user_id=? AND listing_id=?',
    context.get('user').id,
    Number(context.req.param('listingId')),
  );
  return context.body(null, 204);
});

api.get('/notifications', signedIn, async context => context.json(
  await all(
    context.env.DB,
    'SELECT * FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 50',
    context.get('user').id,
  ),
));

api.patch('/notifications/read', signedIn, async context => {
  await run(context.env.DB, 'UPDATE notifications SET read=1 WHERE user_id=?', context.get('user').id);
  return context.body(null, 204);
});

api.post('/reports', signedIn, async context => context.json(
  await createReport(context.env.DB, context.get('user').id, await requestBody(context)),
  201,
));

api.get('/moderation/reports', signedIn, roles('admin', 'staff'), async context => {
  const db = context.env.DB;
  const query = context.req.query();
  const { page, limit, offset } = paginate(query, 10);
  const status = ['open', 'actioned', 'dismissed'].includes(query.status) ? query.status : null;
  const clause = status ? 'WHERE r.status=?' : '';
  const values = status ? [status] : [];
  const total = (await first(db, `SELECT COUNT(*) c FROM reports r ${clause}`, ...values)).c;
  const items = await all(
    db,
    `SELECT r.*,rp.name reporter_name,l.title listing_title,l.status listing_status,tu.name user_name
     FROM reports r JOIN users rp ON rp.id=r.reporter_id
     LEFT JOIN listings l ON l.id=r.listing_id LEFT JOIN users tu ON tu.id=r.user_id
     ${clause} ORDER BY r.id DESC LIMIT ? OFFSET ?`,
    ...values,
    limit,
    offset,
  );
  return context.json({ items, ...pageMeta(page, limit, total) });
});

api.patch('/moderation/reports/:id', signedIn, roles('admin', 'staff'), async context => {
  const db = context.env.DB;
  const id = Number(context.req.param('id'));
  const body = await requestBody(context);
  if (!['actioned', 'dismissed'].includes(body.status)) {
    throw new HttpError(400, 'Status must be actioned or dismissed');
  }
  const report = await first(db, 'SELECT * FROM reports WHERE id=?', id);
  if (!report) throw new HttpError(404, 'Report not found');
  if (report.status !== 'open') throw new HttpError(409, 'Report already resolved');
  await run(db, 'UPDATE reports SET status=?,resolved_by=? WHERE id=?', body.status, context.get('user').id, id);
  await audit(db, context.get('user').id, 'report.resolve', 'report', id, { status: body.status });
  return context.json(await first(db, 'SELECT * FROM reports WHERE id=?', id));
});

api.patch('/moderation/listings/:id', signedIn, roles('admin', 'staff'), async context => {
  const db = context.env.DB;
  const id = Number(context.req.param('id'));
  const body = await requestBody(context);
  const actions = { hidden: 'listing.hide', active: 'listing.unhide', removed: 'listing.remove' };
  if (!actions[body.status]) throw new HttpError(400, 'Status must be hidden, active or removed');
  const listing = await first(db, 'SELECT * FROM listings WHERE id=?', id);
  if (!listing) throw new HttpError(404, 'Listing not found');
  if (['sold', 'removed'].includes(listing.status) || listing.status === body.status) {
    throw new HttpError(409, `A ${listing.status} listing cannot be set to ${body.status}`);
  }
  await run(db, 'UPDATE listings SET status=? WHERE id=?', body.status, id);
  await audit(db, context.get('user').id, actions[body.status], 'listing', id, { from: listing.status });
  return context.json(await getListing(db, id, { any: true }));
});

api.get('/admin/stats', signedIn, roles('admin'), async context => {
  const db = context.env.DB;
  const count = async sql => (await first(db, sql)).c;
  const [users, activeListings, soldListings, offers, acceptedOffers, openReports, averageRating] = await Promise.all([
    count('SELECT COUNT(*) c FROM users'),
    count("SELECT COUNT(*) c FROM listings WHERE status='active'"),
    count("SELECT COUNT(*) c FROM listings WHERE status='sold'"),
    count('SELECT COUNT(*) c FROM offers'),
    count("SELECT COUNT(*) c FROM offers WHERE status='accepted'"),
    count("SELECT COUNT(*) c FROM reports WHERE status='open'"),
    first(db, 'SELECT ROUND(AVG(rating),2) a FROM reviews'),
  ]);
  const [listingsByCategory, offersByStatus, listingsPerDay] = await Promise.all([
    all(
      db,
      `SELECT c.name label,COUNT(l.id) value FROM categories c
       LEFT JOIN listings l ON l.category_id=c.id GROUP BY c.id ORDER BY c.name`,
    ),
    all(db, 'SELECT status label,COUNT(*) value FROM offers GROUP BY status ORDER BY status'),
    all(
      db,
      `SELECT date(created_at) label,COUNT(*) value FROM listings
       WHERE created_at>=date('now','-13 days') GROUP BY date(created_at) ORDER BY label`,
    ),
  ]);
  return context.json({
    metrics: { users, activeListings, soldListings, offers, acceptedOffers, openReports, averageRating: averageRating.a },
    charts: { listingsByCategory, offersByStatus, listingsPerDay },
  });
});

api.get('/admin/users', signedIn, roles('admin'), async context => {
  const db = context.env.DB;
  const query = context.req.query();
  const { page, limit, offset } = paginate(query, 10);
  const clause = query.q ? 'WHERE name LIKE ? OR email LIKE ?' : '';
  const values = query.q ? [`%${query.q}%`, `%${query.q}%`] : [];
  const total = (await first(db, `SELECT COUNT(*) c FROM users ${clause}`, ...values)).c;
  const items = await all(
    db,
    `SELECT id,name,email,role,created_at,
     (SELECT COUNT(*) FROM listings l WHERE l.seller_id=users.id) listings
     FROM users ${clause} ORDER BY id LIMIT ? OFFSET ?`,
    ...values,
    limit,
    offset,
  );
  return context.json({ items, ...pageMeta(page, limit, total) });
});

api.patch('/admin/users/:id/role', signedIn, roles('admin'), async context => {
  const db = context.env.DB;
  const actor = context.get('user');
  const id = Number(context.req.param('id'));
  const body = await requestBody(context);
  if (!['admin', 'staff', 'user'].includes(body.role)) {
    throw new HttpError(400, 'Role must be admin, staff or user');
  }
  if (id === actor.id) throw new HttpError(400, 'You cannot change your own role');
  const user = await first(db, 'SELECT id,role FROM users WHERE id=?', id);
  if (!user) throw new HttpError(404, 'User not found');
  await run(db, 'UPDATE users SET role=? WHERE id=?', body.role, id);
  await audit(db, actor.id, 'user.role_change', 'user', id, { from: user.role, to: body.role });
  return context.json({ id, role: body.role });
});

api.get('/admin/audit-logs', signedIn, roles('admin'), async context => {
  const db = context.env.DB;
  const query = context.req.query();
  const { page, limit, offset } = paginate(query, 10);
  const clause = query.action ? 'WHERE a.action=?' : '';
  const values = query.action ? [query.action] : [];
  const total = (await first(db, `SELECT COUNT(*) c FROM audit_logs a ${clause}`, ...values)).c;
  const items = await all(
    db,
    `SELECT a.*,u.name actor_name FROM audit_logs a JOIN users u ON u.id=a.actor_id
     ${clause} ORDER BY a.id DESC LIMIT ? OFFSET ?`,
    ...values,
    limit,
    offset,
  );
  return context.json({ items, ...pageMeta(page, limit, total) });
});

export async function serveImage(context) {
  const key = context.req.path.slice('/uploads/'.length);
  if (!/^\d+\/[0-9a-f-]+\.(?:jpg|png|webp)$/i.test(key)) throw new HttpError(404, 'Image not found');
  const object = await context.env.BUCKET.get(key);
  if (!object) throw new HttpError(404, 'Image not found');
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('Content-Type', object.httpMetadata?.contentType || imageContentType(key.slice(key.lastIndexOf('.'))));
  headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  headers.set('ETag', object.httpEtag);
  return new Response(object.body, { headers });
}

export async function handleApi(context) {
  return api.fetch(context.req.raw, context.env, context.executionCtx);
}

export { api };
