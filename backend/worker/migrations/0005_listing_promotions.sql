UPDATE listings SET original_price=20000,promo_percent=10 WHERE title='iPhone 13 128GB';
UPDATE listings SET original_price=350,promo_percent=14 WHERE title='PlayStation 5';
INSERT INTO listing_images(listing_id,url)
SELECT id,'/assets/products/iphone-13.svg' FROM listings l
WHERE l.title='iPhone 13 128GB' AND NOT EXISTS (SELECT 1 FROM listing_images i WHERE i.listing_id=l.id AND i.url='/assets/products/iphone-13.svg');
INSERT INTO listing_images(listing_id,url)
SELECT id,'/assets/products/playstation-5.svg' FROM listings l
WHERE l.title='PlayStation 5' AND NOT EXISTS (SELECT 1 FROM listing_images i WHERE i.listing_id=l.id AND i.url='/assets/products/playstation-5.svg');
INSERT INTO listing_images(listing_id,url)
SELECT id,'/assets/products/oak-dining-table.svg' FROM listings l
WHERE l.title='Oak dining table' AND NOT EXISTS (SELECT 1 FROM listing_images i WHERE i.listing_id=l.id AND i.url='/assets/products/oak-dining-table.svg');
