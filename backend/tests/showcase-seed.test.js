import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {db} from '../src/db/index.js';
import {seedShowcaseProducts} from '../src/db/seed.js';
import {start,stop} from './helpers.js';

before(async()=>{await start()});
after(async()=>{await stop()});

test('showcase products seed into their categories and promotions once',()=>{
assert.equal(seedShowcaseProducts().length,6);
assert.deepEqual(seedShowcaseProducts(),[]);
const titles=['Cyberpunk 2077: Ultimate Edition (PS5)','Modern Family Home',"Men's Graphic T-Shirt",'Health Products (Demo)','Digital Camera Kit','Desktop Computer Set'];
const expected={
'Cyberpunk 2077: Ultimate Edition (PS5)':['Electronics','/assets/products/cyberpunk-2077.jpg'],
'Modern Family Home':['Property','/assets/products/family-apartment.jpg'],
"Men's Graphic T-Shirt":['Fashion','/assets/products/graphic-t-shirt.jpg'],
'Health Products (Demo)':['Health & Beauty','/assets/products/medication-products.jpg'],
'Digital Camera Kit':['Electronics','/assets/products/camera-kit.jpg'],
'Desktop Computer Set':['Electronics','/assets/products/desktop-computer.jpg']
};
const rows=db.prepare(`SELECT l.title,c.name category,l.price,l.original_price,l.promo_percent,i.url image
FROM listings l JOIN categories c ON c.id=l.category_id
JOIN listing_images i ON i.listing_id=l.id
WHERE l.seller_id=(SELECT id FROM users WHERE email='user@vendo.test')
AND l.title IN (${titles.map(()=>'?').join(',')})`).all(...titles);
assert.equal(rows.length,6);
for(const row of rows){
assert.equal(row.promo_percent,Math.round((row.original_price-row.price)/row.original_price*100));
assert.deepEqual([row.category,row.image],expected[row.title]);
}
assert.equal(rows.filter(row=>row.original_price>row.price).length,6);
});
