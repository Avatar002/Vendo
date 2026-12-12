CREATE TABLE listings_new(id INTEGER PRIMARY KEY,seller_id INTEGER NOT NULL REFERENCES users(id),category_id INTEGER NOT NULL REFERENCES categories(id),title TEXT NOT NULL,description TEXT NOT NULL,condition TEXT NOT NULL,governorate TEXT NOT NULL,mode TEXT NOT NULL CHECK(mode IN('sell','swap')),price REAL NOT NULL,currency TEXT NOT NULL CHECK(currency IN('EGP','USD')),price_egp REAL NOT NULL,featured INTEGER NOT NULL DEFAULT 0,status TEXT NOT NULL DEFAULT 'active' CHECK(status IN('active','sold','hidden','removed')),created_at TEXT DEFAULT CURRENT_TIMESTAMP);
INSERT INTO listings_new SELECT id,seller_id,category_id,title,description,condition,governorate,mode,price,currency,price_egp,featured,status,created_at FROM listings;
DROP TABLE listings;
ALTER TABLE listings_new RENAME TO listings;
CREATE INDEX idx_listings_filter ON listings(status,category_id,mode,price_egp);
CREATE TABLE reports(id INTEGER PRIMARY KEY,reporter_id INTEGER NOT NULL REFERENCES users(id),listing_id INTEGER REFERENCES listings(id),user_id INTEGER REFERENCES users(id),reason TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'open' CHECK(status IN('open','actioned','dismissed')),resolved_by INTEGER REFERENCES users(id),created_at TEXT DEFAULT CURRENT_TIMESTAMP,CHECK((listing_id IS NULL)<>(user_id IS NULL)));
CREATE INDEX idx_reports_status ON reports(status,id);
CREATE TABLE audit_logs(id INTEGER PRIMARY KEY,actor_id INTEGER NOT NULL REFERENCES users(id),action TEXT NOT NULL,entity_type TEXT NOT NULL,entity_id INTEGER NOT NULL,details TEXT,created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX idx_audit_action ON audit_logs(action,id);
