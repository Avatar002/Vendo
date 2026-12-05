import {Router} from 'express';
import {authenticate} from '../middleware/auth.js';
import {createReport} from '../services/moderation.js';
const r=Router();
r.post('/',authenticate,(req,res)=>res.status(201).json(createReport(req.user.id,req.body)));
export default r;
