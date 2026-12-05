import {Router} from 'express';
import {db} from '../db/index.js';
import {authenticate,requireRole} from '../middleware/auth.js';
import {HttpError} from '../middleware/errors.js';
import {imageUpload} from '../middleware/upload.js';
import {search,mine,create,update,remove,getListing} from '../services/listings.js';
import {saveImages} from '../services/images.js';
import offers from './offers.js';
const r=Router();
r.get('/',(req,res)=>res.json(search(req.query)));
r.get('/mine',authenticate,(req,res)=>res.json(mine(req.user.id,req.query)));
r.get('/:id',(req,res)=>res.json(getListing(req.params.id)));
r.post('/',authenticate,(req,res)=>res.status(201).json(create(req.user.id,req.body)));
r.patch('/:id',authenticate,(req,res)=>res.json(update(req.params.id,req.user,req.body)));
r.post('/:id/images',authenticate,imageUpload,(req,res)=>res.status(201).json({images:saveImages(req.params.id,req.files,req.user)}));
r.delete('/:id',authenticate,(req,res)=>{
remove(req.params.id,req.user);
res.status(204).end();
});
r.patch('/:id/featured',authenticate,requireRole('admin','staff'),(req,res)=>{
const info=db.prepare('UPDATE listings SET featured=? WHERE id=?').run(req.body.featured?1:0,req.params.id);
if(!info.changes)throw new HttpError(404,'Listing not found');
res.json(getListing(req.params.id,{any:true}));
});
r.use('/:id/offers',offers);
export default r;
