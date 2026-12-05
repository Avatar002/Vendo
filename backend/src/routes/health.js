import {Router} from 'express';
import {db} from '../db/index.js';
const r=Router();
r.get('/',(req,res)=>{db.prepare('SELECT 1').get();res.json({status:'ok',uptime:process.uptime()})});
export default r;
