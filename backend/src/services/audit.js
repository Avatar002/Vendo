import {db} from '../db/index.js';
export const audit=(actorId,action,entityType,entityId,details=null)=>db.prepare('INSERT INTO audit_logs(actor_id,action,entity_type,entity_id,details) VALUES(?,?,?,?,?)').run(actorId,action,entityType,entityId,details&&JSON.stringify(details));
