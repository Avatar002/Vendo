import {Router} from 'express';
import {authenticate,optionalAuth} from '../middleware/auth.js';
import {ownUser,updateOwnProfile,publicProfile} from '../services/profiles.js';
const r=Router();
r.get('/me',authenticate,(req,res)=>res.json(ownUser(req.user.id)));
r.patch('/me',authenticate,(req,res)=>res.json(updateOwnProfile(req.user.id,req.body)));
r.get('/:id',optionalAuth,(req,res)=>res.json(publicProfile(Number(req.params.id),req.user)));
export default r;
