import {Router} from 'express';
import {authenticate,requireRole} from '../middleware/auth.js';
import {listReports,resolveReport,moderateListing} from '../services/moderation.js';
const r=Router();
r.use(authenticate,requireRole('admin','staff'));
r.get('/reports',(req,res)=>res.json(listReports(req.query)));
r.patch('/reports/:id',(req,res)=>res.json(resolveReport(Number(req.params.id),req.user,req.body.status)));
r.patch('/listings/:id',(req,res)=>res.json(moderateListing(Number(req.params.id),req.user,req.body.status)));
export default r;
