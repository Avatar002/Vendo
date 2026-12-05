import {Router} from 'express';
import {db} from '../db/index.js';
import {authenticate} from '../middleware/auth.js';
const r=Router();
r.use(authenticate);
r.get('/',(req,res)=>res.json(db.prepare('SELECT * FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 50').all(req.user.id)));
r.patch('/read',(req,res)=>{
db.prepare('UPDATE notifications SET read=1 WHERE user_id=?').run(req.user.id);
res.status(204).end();
});
export default r;
