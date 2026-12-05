import {Router} from 'express';
import {db} from '../db/index.js';
import {authenticate} from '../middleware/auth.js';
import {HttpError} from '../middleware/errors.js';
import {decorate} from '../services/listings.js';
const r=Router();
r.use(authenticate);
r.get('/',(req,res)=>res.json(decorate(db.prepare("SELECT l.* FROM favorites f JOIN listings l ON l.id=f.listing_id WHERE f.user_id=? AND l.status='active' ORDER BY l.id DESC").all(req.user.id))));
r.put('/:listingId',(req,res)=>{
if(!db.prepare('SELECT 1 FROM listings WHERE id=?').get(req.params.listingId))throw new HttpError(404,'Listing not found');
db.prepare('INSERT OR IGNORE INTO favorites(user_id,listing_id) VALUES(?,?)').run(req.user.id,req.params.listingId);
res.status(204).end();
});
r.delete('/:listingId',(req,res)=>{
db.prepare('DELETE FROM favorites WHERE user_id=? AND listing_id=?').run(req.user.id,req.params.listingId);
res.status(204).end();
});
export default r;
