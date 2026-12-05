import {db} from '../db/index.js';
import {HttpError} from '../middleware/errors.js';
import {paginate,meta} from './pagination.js';
import {audit} from './audit.js';
import {getListing} from './listings.js';
const ACTIONS={hidden:'listing.hide',active:'listing.unhide',removed:'listing.remove'};
export function createReport(reporterId,b){
const {target_type:type,target_id:targetId,reason}=b;
if(!['listing','user'].includes(type))throw new HttpError(400,'Target type must be listing or user');
if(typeof reason!=='string'||reason.trim().length<5||reason.length>500)throw new HttpError(400,'Reason must be 5 to 500 characters');
const target=type==='listing'?db.prepare('SELECT seller_id owner FROM listings WHERE id=?').get(targetId):db.prepare('SELECT id owner FROM users WHERE id=?').get(targetId);
if(!target)throw new HttpError(404,'Report target not found');
if(target.owner===reporterId)throw new HttpError(400,'You cannot report yourself or your own listing');
const col=type==='listing'?'listing_id':'user_id';
if(db.prepare(`SELECT 1 FROM reports WHERE reporter_id=? AND ${col}=? AND status='open'`).get(reporterId,targetId))throw new HttpError(409,'You already have an open report on this target');
const id=db.prepare(`INSERT INTO reports(reporter_id,${col},reason) VALUES(?,?,?)`).run(reporterId,targetId,reason.trim()).lastInsertRowid;
return db.prepare('SELECT * FROM reports WHERE id=?').get(id);
}
export function listReports(q){
const {page,limit,offset}=paginate(q,10);
const status=['open','actioned','dismissed'].includes(q.status)?q.status:null;
const where=status?'WHERE r.status=?':'';
const args=status?[status]:[];
const total=db.prepare(`SELECT COUNT(*) c FROM reports r ${where}`).get(...args).c;
const items=db.prepare(`SELECT r.*,rp.name reporter_name,l.title listing_title,l.status listing_status,tu.name user_name FROM reports r JOIN users rp ON rp.id=r.reporter_id LEFT JOIN listings l ON l.id=r.listing_id LEFT JOIN users tu ON tu.id=r.user_id ${where} ORDER BY r.id DESC LIMIT ? OFFSET ?`).all(...args,limit,offset);
return {items,...meta(page,limit,total)};
}
export function resolveReport(id,actor,status){
if(!['actioned','dismissed'].includes(status))throw new HttpError(400,'Status must be actioned or dismissed');
const r=db.prepare('SELECT * FROM reports WHERE id=?').get(id);
if(!r)throw new HttpError(404,'Report not found');
if(r.status!=='open')throw new HttpError(409,'Report already resolved');
db.prepare('UPDATE reports SET status=?,resolved_by=? WHERE id=?').run(status,actor.id,id);
audit(actor.id,'report.resolve','report',id,{status});
return db.prepare('SELECT * FROM reports WHERE id=?').get(id);
}
export function moderateListing(id,actor,status){
if(!ACTIONS[status])throw new HttpError(400,'Status must be hidden, active or removed');
const l=db.prepare('SELECT * FROM listings WHERE id=?').get(id);
if(!l)throw new HttpError(404,'Listing not found');
if(['sold','removed'].includes(l.status)||l.status===status)throw new HttpError(409,`A ${l.status} listing cannot be set to ${status}`);
db.prepare('UPDATE listings SET status=? WHERE id=?').run(status,id);
audit(actor.id,ACTIONS[status],'listing',id,{from:l.status});
return getListing(id,{any:true});
}
