export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export async function first(db, sql, ...values) {
  return db.prepare(sql).bind(...values).first();
}

export async function all(db, sql, ...values) {
  const result = await db.prepare(sql).bind(...values).all();
  return result.results;
}

export async function run(db, sql, ...values) {
  return db.prepare(sql).bind(...values).run();
}

export function insertedId(result) {
  return result.meta.last_row_id;
}

export function changed(result) {
  return result.meta.changes;
}

export const json = (context, body, status = 200) =>
  context.json(body, status);

export function paginate(query, defaultLimit = 12) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(query.limit, 10) || defaultLimit));
  return { page, limit, offset: (page - 1) * limit };
}

export const pageMeta = (page, limit, total) => ({
  page,
  limit,
  total,
  pages: Math.ceil(total / limit),
});

export const GOVERNORATES = [
  'Alexandria', 'Aswan', 'Asyut', 'Beheira', 'Beni Suef', 'Cairo',
  'Dakahlia', 'Damietta', 'Faiyum', 'Gharbia', 'Giza', 'Ismailia',
  'Kafr El Sheikh', 'Luxor', 'Matruh', 'Minya', 'Monufia', 'New Valley',
  'North Sinai', 'Port Said', 'Qalyubia', 'Qena', 'Red Sea', 'Sharqia',
  'Sohag', 'South Sinai', 'Suez',
];

export function normalizePhone(value) {
  if (typeof value !== 'string') return null;
  const compact = value.replace(/[\s()-]/g, '');
  const local = compact.match(/^(?:\+20|0020|0)(1[0125]\d{8})$/);
  if (local) return `+20${local[1]}`;
  return /^\+[1-9]\d{7,14}$/.test(compact) ? compact : null;
}

export async function parseProfile(body, required = []) {
  const rules = {
    name: {
      check: value => typeof value === 'string' && value.trim().length > 0 && value.trim().length <= 80,
      clean: value => value.trim(),
      message: 'Name must be 1 to 80 characters',
    },
    phone: {
      nullable: true,
      check: value => normalizePhone(value) !== null,
      clean: normalizePhone,
      message: 'Enter a valid phone number',
    },
    governorate: {
      check: value => GOVERNORATES.includes(value),
      clean: value => value,
      message: 'Choose a valid governorate',
    },
    city_area: {
      nullable: true,
      check: value => typeof value === 'string' && value.length <= 120,
      clean: value => value.trim() || null,
      message: 'Address must be at most 120 characters',
    },
    bio: {
      nullable: true,
      check: value => typeof value === 'string' && value.length <= 500,
      clean: value => value.trim() || null,
      message: 'Bio must be at most 500 characters',
    },
    show_phone: {
      check: value => typeof value === 'boolean',
      clean: value => value ? 1 : 0,
      message: 'show_phone must be true or false',
    },
  };
  const out = {};
  for (const [key, rule] of Object.entries(rules)) {
    const present = Object.hasOwn(body, key);
    if (!present || (rule.nullable && (body[key] === null || body[key] === ''))) {
      if (required.includes(key)) throw new HttpError(400, rule.message);
      if (present) out[key] = null;
      continue;
    }
    if (!rule.check(body[key])) throw new HttpError(400, rule.message);
    out[key] = rule.clean(body[key]);
  }
  return out;
}

export function toEgp(amount, currency, env) {
  return currency === 'USD' ? amount * Number(env.USD_TO_EGP || 50) : amount;
}

export function equalValue(a, b) {
  return Math.abs(a - b) <= Math.max(a, b) * 0.05;
}

const PRIOR_MEAN = 3.5;
const PRIOR_WEIGHT = 3;

export function summarizeTrust(count, sum) {
  const score = Math.round(((sum + PRIOR_MEAN * PRIOR_WEIGHT) / (count + PRIOR_WEIGHT)) / 5 * 100);
  const badge = count === 0 ? 'New'
    : score >= 85 && count >= 5 ? 'Trusted'
      : score >= 70 && count >= 2 ? 'Reliable'
        : score < 50 && count >= 3 ? 'Caution' : 'Building';
  return {
    count,
    average: count ? Number((sum / count).toFixed(2)) : null,
    score,
    badge,
  };
}

export function imageExtension(bytes) {
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return '.jpg';
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length > 8 && png.every((byte, index) => bytes[index] === byte)) return '.png';
  if (bytes.length > 12
    && String.fromCharCode(...bytes.subarray(0, 4)) === 'RIFF'
    && String.fromCharCode(...bytes.subarray(8, 12)) === 'WEBP') return '.webp';
  return null;
}

export function imageContentType(extension) {
  return { '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' }[extension] || null;
}

export const randomId = () => crypto.randomUUID();
