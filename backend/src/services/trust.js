import {db} from '../db/index.js';
const PRIOR_MEAN=3.5,PRIOR_WEIGHT=3;
function summarize(count,sum){
const score=Math.round(((sum+PRIOR_MEAN*PRIOR_WEIGHT)/(count+PRIOR_WEIGHT))/5*100);
const badge=count===0?'New':score>=85&&count>=5?'Trusted':score>=70&&count>=2?'Reliable':score<50&&count>=3?'Caution':'Building';
return {count,average:count?Number((sum/count).toFixed(2)):null,score,badge};
}
export function trustFor(userIds){
const ids=[...new Set(userIds)];
const map=new Map(ids.map(id=>[id,summarize(0,0)]));
if(!ids.length)return map;
const rows=db.prepare(`SELECT reviewee_id id,COUNT(*) c,SUM(rating) s FROM reviews WHERE reviewee_id IN (${ids.map(()=>'?').join(',')}) GROUP BY reviewee_id`).all(...ids);
rows.forEach(r=>map.set(r.id,summarize(r.c,r.s)));
return map;
}
export function withTrust(rows){
const map=trustFor(rows.map(r=>r.seller_id));
return rows.map(r=>({...r,seller_trust:map.get(r.seller_id)}));
}
