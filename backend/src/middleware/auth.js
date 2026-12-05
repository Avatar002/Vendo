import jwt from 'jsonwebtoken';
import {config} from '../config.js';
import {db} from '../db/index.js';
export const sign=user=>jwt.sign({id:user.id},config.jwtSecret,{expiresIn:'8h'});
function resolveUser(header){
try{
const {id}=jwt.verify((header||'').replace('Bearer ',''),config.jwtSecret);
return db.prepare('SELECT id,role FROM users WHERE id=?').get(id)||null;
}catch{return null}
}
export function authenticate(req,res,next){
const user=resolveUser(req.headers.authorization);
if(!user)return res.status(401).json({error:'Authentication required'});
req.user=user;
next();
}
export function optionalAuth(req,res,next){
req.user=resolveUser(req.headers.authorization);
next();
}
export const requireRole=(...roles)=>(req,res,next)=>roles.includes(req.user.role)?next():res.status(403).json({error:'Forbidden'});
