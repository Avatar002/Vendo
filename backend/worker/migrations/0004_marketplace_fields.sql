CREATE TABLE listings_new(
  id INTEGER PRIMARY KEY,
  seller_id INTEGER NOT NULL REFERENCES users(id),
  category_id INTEGER NOT NULL REFERENCES categories(id),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  condition TEXT NOT NULL,
  governorate TEXT NOT NULL,
  mode TEXT NOT NULL CHECK(mode IN('sell','swap')),
  price REAL NOT NULL,
  currency TEXT NOT NULL CHECK(currency IN('EGP','USD')),
  price_egp REAL NOT NULL,
  featured INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN('active','pending','sold','traded','hidden','removed','rejected')),
  trade_details TEXT,
  trade_value REAL NOT NULL DEFAULT 0,
  original_price REAL NOT NULL DEFAULT 0,
  promo_percent INTEGER NOT NULL DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO listings_new(id,seller_id,category_id,title,description,condition,governorate,mode,price,currency,price_egp,featured,status,trade_details,trade_value,original_price,promo_percent,created_at)
SELECT id,seller_id,category_id,title,description,condition,governorate,mode,price,currency,price_egp,featured,status,NULL,0,0,0,created_at FROM listings;
DROP TABLE listings;
ALTER TABLE listings_new RENAME TO listings;
CREATE INDEX idx_listings_filter ON listings(status,category_id,mode,price_egp);
