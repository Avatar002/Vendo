import {db} from '../db/index.js';
import {toEgp} from './currency.js';
import {HttpError} from '../middleware/errors.js';
import {paginate,meta} from './pagination.js';
import {withTrust} from './trust.js';
import {audit} from './audit.js';
const SORTS={newest:'featured DESC,created_at DESC,id DESC',price_asc:'price_egp ASC',price_desc:'price_egp DESC'};
const text=v=>typeof v==='string'&&v.trim()!=='';
const validators={title:text,description:text,condition:text,governorate:text,mode:v=>['sell','swap'].includes(v),currency:v=>['EGP','USD'].includes(v),price:v=>Number(v)>0,category_id:v=>!!db.prepare('SELECT 1 FROM categories WHERE id=?').get(v),trade_details:v=>v===undefined||v===null||(typeof v==='string'&&v.length<=1000),trade_value:v=>v===undefined||v===null||Number(v)>=0};
const FIELDS=Object.keys(validators);
function clean(b,keys){
const out={};
for(const k of keys){
if(!validators[k](b[k]))throw new HttpError(400,`Invalid ${k}`);
out[k]=typeof b[k]==='string'?b[k].trim():k==='price'?Number(b[k]):b[k];
}
return out;
}
export function withImages(rows){
if(!rows.length)return rows;
const imgs=db.prepare(`SELECT listing_id,url FROM listing_images WHERE listing_id IN (${rows.map(()=>'?').join(',')}) ORDER BY id`).all(...rows.map(r=>r.id));
return rows.map(r=>({...r,images:imgs.filter(i=>i.listing_id===r.id).map(i=>i.url)}));
}
export const decorate=rows=>withTrust(withImages(rows));
export function getListing(id,{any=false}={}){
const row=db.prepare('SELECT l.*,u.name seller_name FROM listings l JOIN users u ON u.id=l.seller_id WHERE l.id=?').get(id);
if(!row||(!any&&['hidden','pending','rejected','removed'].includes(row.status)))throw new HttpError(404,'Listing not found');
return decorate([row])[0];
}
export function search(q){
const where=["status='active'"],args=[];
if(q.q){where.push('(title LIKE ? OR description LIKE ?)');args.push(`%${q.q}%`,`%${q.q}%`)}
for(const f of ['category_id','mode','governorate','condition','seller_id'])if(q[f]){where.push(`${f}=?`);args.push(q[f])}
if(q.min_price){where.push('price_egp>=?');args.push(Number(q.min_price))}
if(q.max_price){where.push('price_egp<=?');args.push(Number(q.max_price))}
const {page,limit,offset}=paginate(q);
const clause=where.join(' AND ');
const total=db.prepare(`SELECT COUNT(*) c FROM listings WHERE ${clause}`).get(...args).c;
const items=decorate(db.prepare(`SELECT * FROM listings WHERE ${clause} ORDER BY ${SORTS[q.sort]||SORTS.newest} LIMIT ? OFFSET ?`).all(...args,limit,offset));
return {items,...meta(page,limit,total)};
}
export function mine(userId,q){
const {page,limit,offset}=paginate(q);
const total=db.prepare("SELECT COUNT(*) c FROM listings WHERE seller_id=? AND status!='removed'").get(userId).c;
const items=withImages(db.prepare("SELECT * FROM listings WHERE seller_id=? AND status!='removed' ORDER BY id DESC LIMIT ? OFFSET ?").all(userId,limit,offset));
const summary={
 total,
 active:db.prepare("SELECT COUNT(*) c FROM listings WHERE seller_id=? AND status='active'").get(userId).c,
 sold:db.prepare("SELECT COUNT(*) c FROM listings WHERE seller_id=? AND status IN('sold','traded')").get(userId).c,
 trading:db.prepare("SELECT COUNT(*) c FROM listings WHERE seller_id=? AND mode='swap' AND status!='removed'").get(userId).c
};
return {items,summary,...meta(page,limit,total)};
}
export function create(sellerId,b){
const v=clean(b,FIELDS);
if(b.trade_details!==undefined)v.trade_details=typeof b.trade_details==='string'?b.trade_details.trim():null;
if(b.trade_value!==undefined)v.trade_value=Number(b.trade_value)||0;
const id=db.prepare('INSERT INTO listings(seller_id,category_id,title,description,condition,governorate,mode,price,currency,price_egp) VALUES(?,?,?,?,?,?,?,?,?,?)').run(sellerId,v.category_id,v.title,v.description,v.condition,v.governorate,v.mode,v.price,v.currency,toEgp(v.price,v.currency)).lastInsertRowid;
if(v.trade_details!==undefined||v.trade_value!==undefined){
db.prepare('UPDATE listings SET trade_details=?,trade_value=? WHERE id=?').run(v.trade_details??null,v.trade_value??0,id);
}
return getListing(id);
}
export function update(id,user,b){
const row=db.prepare('SELECT * FROM listings WHERE id=?').get(id);
if(!row||row.status==='removed')throw new HttpError(404,'Listing not found');
if(row.seller_id!==user.id)throw new HttpError(403,'Forbidden');
if(row.status!=='active')throw new HttpError(409,'Only active listings can be edited');
const keys=FIELDS.filter(k=>k in b);
if(!keys.length)throw new HttpError(400,'No changes provided');
const out=clean(b,keys);
const merged={...row,...out};
out.price_egp=toEgp(merged.price,merged.currency);
const cols=Object.keys(out);
db.prepare(`UPDATE listings SET ${cols.map(c=>`${c}=?`).join(',')} WHERE id=?`).run(...cols.map(c=>out[c]),id);
return getListing(id);
}
export function getOwned(id,user){
const row=db.prepare('SELECT * FROM listings WHERE id=?').get(id);
if(!row)throw new HttpError(404,'Listing not found');
if(row.seller_id!==user.id&&user.role==='user')throw new HttpError(403,'Forbidden');
return row;
}
export function remove(id,user){
const row=db.prepare('SELECT * FROM listings WHERE id=?').get(id);
if(!row)throw new HttpError(404,'Listing not found');
if(row.seller_id!==user.id&&!['staff','admin'].includes(user.role))throw new HttpError(403,'Forbidden');
if(row.status==='removed')throw new HttpError(404,'Listing not found');
db.prepare("UPDATE listings SET status='removed' WHERE id=?").run(row.id);
audit(user.id,'listing.delete','listing',row.id,{from:row.status});
}
