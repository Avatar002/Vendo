import {db} from '../db/index.js';
import {HttpError} from '../middleware/errors.js';
import {push} from './hub.js';
import {notify} from './notifications.js';
export function participantOffer(offerId,userId){
const o=db.prepare('SELECT o.*,l.seller_id FROM offers o JOIN listings l ON l.id=o.listing_id WHERE o.id=?').get(offerId);
if(!o)throw new HttpError(404,'Offer not found');
if(o.buyer_id!==userId&&o.seller_id!==userId)throw new HttpError(403,'Forbidden');
return o;
}
export function listMessages(offerId,userId){
participantOffer(offerId,userId);
return db.prepare('SELECT m.*,u.name sender_name FROM messages m JOIN users u ON u.id=m.sender_id WHERE m.offer_id=? ORDER BY m.id').all(offerId);
}
export function addMessage(offerId,userId,body){
const o=participantOffer(offerId,userId);
if(typeof body!=='string'||!body.trim()||body.length>1000)throw new HttpError(400,'Message must be 1 to 1000 characters');
const id=db.prepare('INSERT INTO messages(offer_id,sender_id,body) VALUES(?,?,?)').run(offerId,userId,body.trim()).lastInsertRowid;
const msg=db.prepare('SELECT m.*,u.name sender_name FROM messages m JOIN users u ON u.id=m.sender_id WHERE m.id=?').get(id);
for(const uid of [o.buyer_id,o.seller_id])push(uid,'message',msg);
notify(userId===o.buyer_id?o.seller_id:o.buyer_id,'message',`New message from ${msg.sender_name}`,offerId);
return msg;
}
export const listForUser=userId=>db.prepare(`SELECT o.*,EXISTS(SELECT 1 FROM reviews r WHERE r.offer_id=o.id AND r.reviewer_id=?) reviewed,l.title listing_title,l.seller_id,l.price listing_price,l.currency listing_currency,b.name buyer_name,s.name seller_name,sl.title swap_title,CASE WHEN o.status='accepted' OR cu.show_phone=1 THEN cu.phone END contact_phone FROM offers o JOIN listings l ON l.id=o.listing_id JOIN users b ON b.id=o.buyer_id JOIN users s ON s.id=l.seller_id JOIN users cu ON cu.id=CASE WHEN o.buyer_id=? THEN l.seller_id ELSE o.buyer_id END LEFT JOIN listings sl ON sl.id=o.swap_listing_id WHERE o.buyer_id=? OR l.seller_id=? ORDER BY o.id DESC`).all(userId,userId,userId,userId);
