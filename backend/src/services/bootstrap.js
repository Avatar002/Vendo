import {db} from '../db/index.js';
import {audit} from './audit.js';

export function promoteAdmin(email){
const user=db.prepare('SELECT id,role FROM users WHERE email=?').get(email);
if(!user)throw new Error(`No account found for ${email}. Register that account before promoting it.`);
if(user.role==='admin')return false;
db.transaction(()=>{
db.prepare("UPDATE users SET role='admin' WHERE id=?").run(user.id);
audit(user.id,'user.role_bootstrap','user',user.id,{from:user.role,to:'admin',source:'operator_cli'});
})();
return true;
}
