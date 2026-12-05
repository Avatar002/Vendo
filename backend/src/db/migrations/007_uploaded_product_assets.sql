UPDATE listings SET original_price=20000,promo_percent=10 WHERE title='iPhone 13 128GB';
UPDATE listings SET original_price=350,promo_percent=14 WHERE title='PlayStation 5';
UPDATE listings SET original_price=250,promo_percent=20 WHERE title='Oak dining table';

DELETE FROM listing_images WHERE listing_id IN (SELECT id FROM listings WHERE title IN('iPhone 13 128GB','PlayStation 5','Oak dining table'));
INSERT INTO listing_images(listing_id,url) SELECT id,'/assets/products/iphone-13-128gb.jpg' FROM listings WHERE title='iPhone 13 128GB';
INSERT INTO listing_images(listing_id,url) SELECT id,'/assets/products/playstation-5.jpg' FROM listings WHERE title='PlayStation 5';
INSERT INTO listing_images(listing_id,url) SELECT id,'/assets/products/oak-dining-table.jpg' FROM listings WHERE title='Oak dining table';

