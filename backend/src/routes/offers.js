import {Router} from 'express';
import {db} from '../db/index.js';
import {authenticate} from '../middleware/auth.js';
import {HttpError} from '../middleware/errors.js';
import {toEgp,isEqualValue} from '../services/currency.js';
import {notify} from '../services/notifications.js';
const r=Router({mergeParams:true});
r.post('/',authenticate,(req,res)=>{
const l=db.prepare("SELECT * FROM listings WHERE id=? AND status='active'").get(req.params.id);
if(!l)throw new HttpError(404,'Listing not found');
if(l.seller_id===req.user.id)throw new HttpError(400,'Cannot make an offer on your own listing');
const {type}=req.body;
let amount=null,swapId=null;
if(type==='cash'){
amount=Number(req.body.amount);
if(!(amount>0))throw new HttpError(400,'Offer amount must be positive');
}else if(type==='swap'){
const s=db.prepare("SELECT * FROM listings WHERE id=? AND seller_id=? AND status='active'").get(req.body.swap_listing_id,req.user.id);
if(!s)throw new HttpError(400,'Swap listing must be one of your active listings');
if(!isEqualValue(s.price_egp,l.price_egp))throw new HttpError(422,'Swap items must be of equal value');
swapId=s.id;
}else throw new HttpError(400,'Offer type must be cash or swap');
const id=db.prepare('INSERT INTO offers(listing_id,buyer_id,type,amount,swap_listing_id) VALUES(?,?,?,?,?)').run(l.id,req.user.id,type,amount&&toEgp(amount,req.body.currency||'EGP'),swapId).lastInsertRowid;
notify(l.seller_id,'offer',`New ${type==='swap'?'swap proposal':'cash offer'} on "${l.title}"`,id);
res.status(201).json(db.prepare('SELECT * FROM offers WHERE id=?').get(id));
});
r.patch('/:offerId',authenticate,(req,res)=>{
const o=db.prepare('SELECT o.*,l.seller_id,l.title,l.status listing_status FROM offers o JOIN listings l ON l.id=o.listing_id WHERE o.id=? AND o.listing_id=?').get(req.params.offerId,req.params.id);
if(!o)throw new HttpError(404,'Offer not found');
const {status}=req.body;
const allowed=req.user.id===o.seller_id?['accepted','rejected']:req.user.id===o.buyer_id?['cancelled']:null;
if(!allowed)throw new HttpError(403,'Forbidden');
if(!allowed.includes(status))throw new HttpError(400,'Invalid status for your role');
if(o.status!=='pending')throw new HttpError(409,'Offer already resolved');
if(status==='accepted'){
if(o.listing_status!=='active')throw new HttpError(409,'Listing is no longer available');
if(o.swap_listing_id&&!db.prepare("SELECT 1 FROM listings WHERE id=? AND status='active'").get(o.swap_listing_id))throw new HttpError(409,'Swap listing is no longer available');
}
db.transaction(()=>{
db.prepare('UPDATE offers SET status=? WHERE id=?').run(status,o.id);
if(status==='accepted'){
db.prepare("UPDATE listings SET status='sold' WHERE id=? OR id=?").run(o.listing_id,o.swap_listing_id);
db.prepare("UPDATE offers SET status='rejected' WHERE listing_id=? AND status='pending'").run(o.listing_id);
}
})();
notify(status==='cancelled'?o.seller_id:o.buyer_id,'offer',`Offer on "${o.title}" ${status}`,o.id);
res.json(db.prepare('SELECT * FROM offers WHERE id=?').get(o.id));
});
export default r;
