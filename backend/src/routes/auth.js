import {Router} from 'express';
import bcrypt from 'bcryptjs';
import {db} from '../db/index.js';
import {sign} from '../middleware/auth.js';
import {HttpError} from '../middleware/errors.js';
import {parseProfile,ownUser} from '../services/profiles.js';
const r=Router();
r.post('/register',(req,res)=>{
const {email,password}=req.body;
if(typeof email!=='string'||!/^\S+@\S+\.\S+$/.test(email)||typeof password!=='string'||password.length<8)throw new HttpError(400,'A valid email and a password of at least 8 characters are required');
const p=parseProfile(req.body,['name','phone','governorate']);
if(db.prepare('SELECT 1 FROM users WHERE email=?').get(email))throw new HttpError(409,'Email already registered');
const id=db.prepare('INSERT INTO users(email,password_hash,name,phone,governorate,city_area,bio,show_phone) VALUES(?,?,?,?,?,?,?,?)').run(email,bcrypt.hashSync(password,10),p.name,p.phone,p.governorate,p.city_area??null,p.bio??null,p.show_phone??0).lastInsertRowid;
const user=ownUser(id);
res.status(201).json({token:sign(user),user});
});
r.post('/login',(req,res)=>{
const {email,password}=req.body;
const row=typeof email==='string'&&db.prepare('SELECT id,password_hash FROM users WHERE email=?').get(email);
if(!row||typeof password!=='string'||!bcrypt.compareSync(password,row.password_hash))throw new HttpError(401,'Invalid credentials');
res.json({token:sign(row),user:ownUser(row.id)});
});
export default r;
