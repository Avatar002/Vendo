import {db} from '../db/index.js';
import {push} from './hub.js';
export function notify(userId,type,body,offerId){
const id=db.prepare('INSERT INTO notifications(user_id,type,body,offer_id) VALUES(?,?,?,?)').run(userId,type,body,offerId).lastInsertRowid;
push(userId,'notification',db.prepare('SELECT * FROM notifications WHERE id=?').get(id));
}
