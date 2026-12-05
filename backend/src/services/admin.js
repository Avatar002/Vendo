import {db} from '../db/index.js';
import {HttpError} from '../middleware/errors.js';
import {paginate,meta} from './pagination.js';
import {audit} from './audit.js';
const count=sql=>db.prepare(sql).get().c;
export function stats(){
return {
metrics:{users:count('SELECT COUNT(*) c FROM users'),activeListings:count("SELECT COUNT(*) c FROM listings WHERE status='active'"),soldListings:count("SELECT COUNT(*) c FROM listings WHERE status='sold'"),offers:count('SELECT COUNT(*) c FROM offers'),acceptedOffers:count("SELECT COUNT(*) c FROM offers WHERE status='accepted'"),openReports:count("SELECT COUNT(*) c FROM reports WHERE status='open'"),averageRating:db.prepare('SELECT ROUND(AVG(rating),2) a FROM reviews').get().a},
charts:{
listingsByCategory:db.prepare('SELECT c.name label,COUNT(l.id) value FROM categories c LEFT JOIN listings l ON l.category_id=c.id GROUP BY c.id ORDER BY c.name').all(),
offersByStatus:db.prepare('SELECT status label,COUNT(*) value FROM offers GROUP BY status ORDER BY status').all(),
listingsPerDay:db.prepare("SELECT date(created_at) label,COUNT(*) value FROM listings WHERE created_at>=date('now','-13 days') GROUP BY date(created_at) ORDER BY label").all()
}
};
}
export function listUsers(q){
const {page,limit,offset}=paginate(q,10);
const where=q.q?'WHERE name LIKE ? OR email LIKE ?':'';
const args=q.q?[`%${q.q}%`,`%${q.q}%`]:[];
const total=db.prepare(`SELECT COUNT(*) c FROM users ${where}`).get(...args).c;
const items=db.prepare(`SELECT id,name,email,role,created_at,(SELECT COUNT(*) FROM listings l WHERE l.seller_id=users.id) listings FROM users ${where} ORDER BY id LIMIT ? OFFSET ?`).all(...args,limit,offset);
return {items,...meta(page,limit,total)};
}
export function changeRole(actor,id,role){
if(!['admin','staff','user'].includes(role))throw new HttpError(400,'Role must be admin, staff or user');
if(id===actor.id)throw new HttpError(400,'You cannot change your own role');
const u=db.prepare('SELECT id,role FROM users WHERE id=?').get(id);
if(!u)throw new HttpError(404,'User not found');
db.prepare('UPDATE users SET role=? WHERE id=?').run(role,id);
audit(actor.id,'user.role_change','user',id,{from:u.role,to:role});
return {id,role};
}
export function listAudit(q){
const {page,limit,offset}=paginate(q,10);
const where=q.action?'WHERE a.action=?':'';
const args=q.action?[q.action]:[];
const total=db.prepare(`SELECT COUNT(*) c FROM audit_logs a ${where}`).get(...args).c;
const items=db.prepare(`SELECT a.*,u.name actor_name FROM audit_logs a JOIN users u ON u.id=a.actor_id ${where} ORDER BY a.id DESC LIMIT ? OFFSET ?`).all(...args,limit,offset);
return {items,...meta(page,limit,total)};
}
