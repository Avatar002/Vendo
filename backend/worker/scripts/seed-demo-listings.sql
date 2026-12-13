WITH demo_listings(
  title,description,category,condition,governorate,mode,price,featured,
  trade_details,original_price,promo_percent,image_url
) AS (VALUES
  (
    '[DEMO] 4K Camera Kit',
    'Fictional demo listing using the supplied camera photo. This is not an actual product or sale. Use this page to test Vendo marketplace features.',
    'Electronics','good','Cairo','sell',14500,1,NULL,17000,15,'/assets/products/digital-camera-kit.jpg'
  ),
  (
    '[DEMO] Desktop Computer Setup',
    'Fictional demo listing using the supplied desktop photo. This is not an actual product or sale. Use this page to test Vendo marketplace features.',
    'Electronics','good','Giza','sell',18500,0,NULL,0,0,'/assets/products/desktop-computer.jpg'
  ),
  (
    '[DEMO] PlayStation Game',
    'Fictional demo listing using the supplied game photo. This is not an actual product or sale. Use this page to test Vendo marketplace features.',
    'Electronics','like new','Cairo','sell',1300,0,NULL,0,0,'/assets/products/cyberpunk-2077.jpg'
  ),
  (
    '[DEMO] Modern Home Interior',
    'Fictional property-category demo using the supplied interior photo. No real property is offered for sale. Use this page to test Vendo marketplace features.',
    'Property','good','Cairo','sell',3200000,0,NULL,0,0,'/assets/products/family-apartment.jpg'
  ),
  (
    '[DEMO] Smartphone',
    'Fictional demo listing using the supplied smartphone photo. This is not an actual product or sale. Use this page to test Vendo marketplace features.',
    'Electronics','like new','Alexandria','sell',22000,0,NULL,0,0,'/assets/products/iphone-13.jpg'
  ),
  (
    '[DEMO] PlayStation Console - Trade Demo',
    'Fictional demo listing using the supplied console photo. This is not an actual product or trade. Use this page to test Vendo marketplace features.',
    'Electronics','good','Cairo','swap',3233,0,
    'Demo trade request: an imaginary gaming item of similar value.',0,0,'/assets/products/playstation-5.jpg'
  ),
  (
    '[DEMO] Printed T-shirt',
    'Fictional demo listing using the supplied clothing photo. This is not an actual product or sale. Use this page to test Vendo marketplace features.',
    'Fashion','new','Giza','sell',400,0,NULL,0,0,'/assets/products/printed-t-shirt.jpg'
  ),
  (
    '[DEMO] Dining Set - Trade Demo',
    'Fictional demo listing using the supplied dining set photo. This is not an actual product or trade. Use this page to test Vendo marketplace features.',
    'Furniture','good','Cairo','swap',15000,0,
    'Demo trade request: an imaginary furniture item of similar value.',0,0,'/assets/products/dining-set.jpg'
  ),
  (
    '[DEMO] 32-inch Smart TV',
    'Fictional demo listing using the supplied television photo. This is not an actual product or sale. Use this page to test Vendo marketplace features.',
    'Electronics','good','Alexandria','sell',4500,0,NULL,5500,18,'/assets/products/smart-tv.jpg'
  )
),
demo_admin AS (
  SELECT id FROM users WHERE role='admin' ORDER BY id LIMIT 1
)
INSERT INTO listings(
  seller_id,category_id,title,description,condition,governorate,mode,price,currency,price_egp,
  featured,status,trade_details,trade_value,original_price,promo_percent
)
SELECT
  demo_admin.id,categories.id,demo_listings.title,demo_listings.description,demo_listings.condition,
  demo_listings.governorate,demo_listings.mode,demo_listings.price,'EGP',demo_listings.price,
  demo_listings.featured,'active',demo_listings.trade_details,0,demo_listings.original_price,
  demo_listings.promo_percent
FROM demo_listings
CROSS JOIN demo_admin
JOIN categories ON categories.name=demo_listings.category
WHERE NOT EXISTS (
  SELECT 1 FROM listings WHERE listings.title=demo_listings.title
);

WITH demo_images(title,image_url) AS (VALUES
  ('[DEMO] 4K Camera Kit','/assets/products/digital-camera-kit.jpg'),
  ('[DEMO] Desktop Computer Setup','/assets/products/desktop-computer.jpg'),
  ('[DEMO] PlayStation Game','/assets/products/cyberpunk-2077.jpg'),
  ('[DEMO] Modern Home Interior','/assets/products/family-apartment.jpg'),
  ('[DEMO] Smartphone','/assets/products/iphone-13.jpg'),
  ('[DEMO] PlayStation Console - Trade Demo','/assets/products/playstation-5.jpg'),
  ('[DEMO] Printed T-shirt','/assets/products/printed-t-shirt.jpg'),
  ('[DEMO] Dining Set - Trade Demo','/assets/products/dining-set.jpg'),
  ('[DEMO] 32-inch Smart TV','/assets/products/smart-tv.jpg')
)
INSERT INTO listing_images(listing_id,url)
SELECT listings.id,demo_images.image_url
FROM demo_images
JOIN listings ON listings.title=demo_images.title
WHERE NOT EXISTS (
  SELECT 1 FROM listing_images
  WHERE listing_images.listing_id=listings.id AND listing_images.url=demo_images.image_url
);

UPDATE listings
SET price=3233,price_egp=3233
WHERE title='[DEMO] PlayStation Console - Trade Demo'
AND seller_id=(SELECT id FROM users WHERE role='admin' ORDER BY id LIMIT 1);
