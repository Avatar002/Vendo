import bcrypt from 'bcryptjs';
import {db} from './index.js';
import {toEgp} from '../services/currency.js';
export function seed(){
if(db.prepare('SELECT COUNT(*) c FROM users').get().c)return;
const u=db.prepare('INSERT INTO users(email,name,password_hash,role,phone,governorate,city_area,bio) VALUES(?,?,?,?,?,?,?,?)');
[['admin@vendo.test','Admin','admin','+201012345678','Cairo','Nasr City','Runs the Vendo marketplace.'],['staff@vendo.test','Staff','staff','+201123456789','Alexandria','Smouha','Reviews reports and keeps listings clean.'],['user@vendo.test','Standard User','user','+201234567890','Giza','Dokki','Sells electronics and furniture.']].forEach(([e,n,r,ph,g,c,bio])=>u.run(e,n,bcrypt.hashSync('Password123!',10),r,ph,g,c,bio));
const c=db.prepare('INSERT OR IGNORE INTO categories(name) VALUES(?)');
['Electronics','Vehicles','Furniture','Fashion','Property'].forEach(n=>c.run(n));
const l=db.prepare('INSERT INTO listings(seller_id,category_id,title,description,condition,governorate,mode,price,currency,price_egp,featured) VALUES(?,?,?,?,?,?,?,?,?,?,?)');
[[3,1,'iPhone 13 128GB','Clean, battery 89%','used','Giza','sell',18000,'EGP',1],[3,3,'Oak dining table','Seats six','good','Alexandria','swap',200,'USD',0],[3,1,'PlayStation 5','Disc edition with two pads','like new','Cairo','sell',300,'USD',1]]
.forEach(([s,cat,t,d,co,g,m,p,cu,f])=>l.run(s,cat,t,d,co,g,m,p,cu,toEgp(p,cu),f));

const promo=db.prepare('UPDATE listings SET original_price=?,promo_percent=? WHERE title=?');
promo.run(20000,10,'iPhone 13 128GB');
promo.run(350,14,'PlayStation 5');

}

const showcaseProducts=[
{category:'Electronics',title:'Cyberpunk 2077: Ultimate Edition (PS5)',description:'PlayStation 5 game disc with the Phantom Liberty expansion.',condition:'like new',price:2000,originalPrice:2300,promo:13,image:'/assets/products/cyberpunk-2077.jpg'},
{category:'Property',title:'Modern Family Home',description:'Bright modern living space with an open-plan kitchen and furnished living room.',condition:'good',price:5000000,originalPrice:5500000,promo:9,image:'/assets/products/family-apartment.jpg'},
{category:'Fashion',title:"Men's Graphic T-Shirt",description:'Casual graphic T-shirt in an olive color.',condition:'new',price:450,originalPrice:600,promo:25,image:'/assets/products/graphic-t-shirt.jpg'},
{category:'Health & Beauty',title:'Health Products (Demo)',description:'Illustrative demo listing for the supplied image; product contents are not identified or verified.',condition:'new',price:600,originalPrice:750,promo:20,image:'/assets/products/medication-products.jpg'},
{category:'Electronics',title:'Digital Camera Kit',description:'Digital camera with accessories shown in the product photo.',condition:'like new',price:5500,originalPrice:6500,promo:15,image:'/assets/products/camera-kit.jpg'},
{category:'Electronics',title:'Desktop Computer Set',description:'Desktop computer set with monitor, keyboard, and mouse.',condition:'good',price:22000,originalPrice:25000,promo:12,image:'/assets/products/desktop-computer.jpg'}
];

export function seedShowcaseProducts(){
const seller=db.prepare("SELECT id FROM users WHERE email='user@vendo.test'").get();
if(!seller)return [];
const categoryInsert=db.prepare('INSERT OR IGNORE INTO categories(name) VALUES(?)');
const categoryId=db.prepare('SELECT id FROM categories WHERE name=?');
const exists=db.prepare('SELECT id FROM listings WHERE seller_id=? AND title=?');
const createListing=db.prepare(`INSERT INTO listings
(seller_id,category_id,title,description,condition,governorate,mode,price,currency,price_egp,featured,status,original_price,promo_percent)
VALUES(?,?,?,?,?,'Cairo','sell',?,'EGP',?,0,'active',?,?)`);
const addImage=db.prepare('INSERT INTO listing_images(listing_id,url) VALUES(?,?)');
return db.transaction(()=>{
const inserted=[];
for(const product of showcaseProducts){
categoryInsert.run(product.category);
const existing=exists.get(seller.id,product.title);
if(existing)continue;
const category=categoryId.get(product.category);
const result=createListing.run(seller.id,category.id,product.title,product.description,product.condition,product.price,product.price,product.originalPrice,product.promo);
addImage.run(result.lastInsertRowid,product.image);
inserted.push(Number(result.lastInsertRowid));
}
return inserted;
})();
}
