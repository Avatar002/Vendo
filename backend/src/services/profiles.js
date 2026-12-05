import {db} from '../db/index.js';
import {HttpError} from '../middleware/errors.js';
import {GOVERNORATES} from './options.js';
import {normalizePhone} from './phone.js';
import {trustFor} from './trust.js';
const blank=v=>v===null||v==='';
const rules={
name:{check:v=>typeof v==='string'&&v.trim().length>0&&v.trim().length<=80,clean:v=>v.trim(),message:'Name must be 1 to 80 characters'},
phone:{nullable:true,check:v=>normalizePhone(v)!==null,clean:normalizePhone,message:'Enter a valid phone number'},
governorate:{check:v=>GOVERNORATES.includes(v),clean:v=>v,message:'Choose a valid governorate'},
city_area:{nullable:true,check:v=>typeof v==='string'&&v.length<=120,clean:v=>v.trim()||null,message:'Address must be at most 120 characters'},
bio:{nullable:true,check:v=>typeof v==='string'&&v.length<=500,clean:v=>v.trim()||null,message:'Bio must be at most 500 characters'},
show_phone:{check:v=>typeof v==='boolean',clean:v=>v?1:0,message:'show_phone must be true or false'}
};
export function parseProfile(body,required=[]){
const out={};
for(const key of Object.keys(rules)){
const rule=rules[key],present=key in body;
if(!present||(rule.nullable&&blank(body[key]))){
if(required.includes(key))throw new HttpError(400,rule.message);
if(present)out[key]=null;
continue;
}
if(!rule.check(body[key]))throw new HttpError(400,rule.message);
out[key]=rule.clean(body[key]);
}
return out;
}
export function ownUser(id){
const row=db.prepare('SELECT id,email,name,role,phone,governorate,city_area,bio,show_phone FROM users WHERE id=?').get(id);
return row&&{...row,show_phone:row.show_phone===1};
}
export function updateOwnProfile(id,body){
const out=parseProfile(body);
if(!Object.keys(out).length)throw new HttpError(400,'No changes provided');
const phone='phone' in out?out.phone:db.prepare('SELECT phone FROM users WHERE id=?').get(id).phone;
if(out.show_phone===1&&!phone)throw new HttpError(400,'Add a phone number before sharing it');
if(!phone)out.show_phone=0;
const cols=Object.keys(out);
db.prepare(`UPDATE users SET ${cols.map(c=>`${c}=?`).join(',')} WHERE id=?`).run(...cols.map(c=>out[c]),id);
return ownUser(id);
}
const sharesAcceptedOffer=(a,b)=>!!db.prepare("SELECT 1 FROM offers o JOIN listings l ON l.id=o.listing_id WHERE o.status='accepted' AND ((o.buyer_id=? AND l.seller_id=?) OR (o.buyer_id=? AND l.seller_id=?))").get(a,b,b,a);
export function publicProfile(userId,viewer){
const row=db.prepare('SELECT id,name,created_at,phone,governorate,city_area,bio,show_phone FROM users WHERE id=?').get(userId);
if(!row)throw new HttpError(404,'User not found');
const visible=row.show_phone===1||(viewer&&(viewer.id===userId||sharesAcceptedOffer(viewer.id,userId)));
const {phone,show_phone,...rest}=row;
const reviews=db.prepare('SELECT r.id,r.rating,r.body,u.name reviewer_name FROM reviews r JOIN users u ON u.id=r.reviewer_id WHERE r.reviewee_id=? ORDER BY r.id DESC LIMIT 20').all(userId);
return {...rest,phone:visible?phone:null,trust:trustFor([userId]).get(userId),reviews};
}
