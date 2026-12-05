import {db} from '../db/index.js';
import {HttpError} from '../middleware/errors.js';
import {participantOffer} from './offers.js';
export function createReview(offerId,userId,{rating,body}){
const o=participantOffer(offerId,userId);
if(o.status!=='accepted')throw new HttpError(409,'Only accepted offers can be reviewed');
const stars=Number(rating);
if(!Number.isInteger(stars)||stars<1||stars>5)throw new HttpError(400,'Rating must be a whole number from 1 to 5');
if(body!=null&&(typeof body!=='string'||body.length>500))throw new HttpError(400,'Review text must be at most 500 characters');
if(db.prepare('SELECT 1 FROM reviews WHERE offer_id=? AND reviewer_id=?').get(offerId,userId))throw new HttpError(409,'You already reviewed this offer');
const id=db.prepare('INSERT INTO reviews(offer_id,reviewer_id,reviewee_id,rating,body) VALUES(?,?,?,?,?)').run(offerId,userId,userId===o.buyer_id?o.seller_id:o.buyer_id,stars,body?.trim()||null).lastInsertRowid;
return db.prepare('SELECT * FROM reviews WHERE id=?').get(id);
}
