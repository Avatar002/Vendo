import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {start,stop,call,login} from './helpers.js';
before(start);
after(stop);
const report=(token,extra={})=>call('/api/v1/reports',{method:'POST',token,body:{target_type:'listing',target_id:1,reason:'Looks like a scam',...extra}});
const moderate=async(status,who='staff')=>call('/api/v1/moderation/listings/1',{method:'PATCH',token:await login(`${who}@vendo.test`),body:{status}});
test('reporting requires authentication',async()=>{assert.equal((await report(null)).status,401)});
test('a listing can be reported once while the report is open',async()=>{
const token=await login('admin@vendo.test');
const r=await report(token);
assert.equal(r.status,201);
assert.equal(r.data.status,'open');
assert.equal((await report(token)).status,409);
});
test('invalid reports are rejected',async()=>{
const token=await login('admin@vendo.test');
assert.equal((await report(token,{reason:'bad'})).status,400);
assert.equal((await report(token,{target_type:'order'})).status,400);
assert.equal((await report(token,{target_id:999})).status,404);
});
test('sellers cannot report their own listings',async()=>{assert.equal((await report(await login('user@vendo.test'))).status,400)});
test('users can be reported',async()=>{assert.equal((await report(await login('admin@vendo.test'),{target_type:'user',target_id:3})).status,201)});
test('standard users cannot read the moderation queue',async()=>{assert.equal((await call('/api/v1/moderation/reports',{token:await login('user@vendo.test')})).status,403)});
test('staff see a paginated queue with target details',async()=>{
const r=await call('/api/v1/moderation/reports?status=open&limit=1',{token:await login('staff@vendo.test')});
assert.equal(r.data.items.length,1);
assert.equal(r.data.pages,2);
assert.equal(r.data.items[0].reporter_name,'Admin');
});
test('hidden listings disappear from public views and can be restored',async()=>{
assert.equal((await moderate('hidden')).data.status,'hidden');
assert.equal((await call('/api/v1/listings/1')).status,404);
assert.equal((await call('/api/v1/listings')).data.total,2);
assert.equal((await moderate('active')).data.status,'active');
assert.equal((await call('/api/v1/listings/1')).status,200);
});
test('setting the same status twice conflicts',async()=>{
await moderate('hidden');
assert.equal((await moderate('hidden')).status,409);
});
test('removed listings are terminal',async()=>{
assert.equal((await moderate('removed')).data.status,'removed');
assert.equal((await moderate('active')).status,409);
});
test('standard users cannot moderate listings',async()=>{assert.equal((await moderate('hidden','user')).status,403)});
test('reports can be resolved once',async()=>{
const token=await login('staff@vendo.test');
assert.equal((await call('/api/v1/moderation/reports/1',{method:'PATCH',token,body:{status:'actioned'}})).data.status,'actioned');
assert.equal((await call('/api/v1/moderation/reports/1',{method:'PATCH',token,body:{status:'dismissed'}})).status,409);
assert.equal((await call('/api/v1/moderation/reports/2',{method:'PATCH',token,body:{status:'open'}})).status,400);
});
test('owners deleting a listing marks it removed',async()=>{
assert.equal((await call('/api/v1/listings/3',{method:'DELETE',token:await login('user@vendo.test')})).status,204);
assert.equal((await call('/api/v1/listings/3')).status,404);
});
test('moderation and deletion actions are audited',async()=>{
const r=await call('/api/v1/admin/audit-logs?limit=50',{token:await login('admin@vendo.test')});
const actions=r.data.items.map(a=>a.action);
for(const a of ['listing.hide','listing.unhide','listing.remove','report.resolve','listing.delete'])assert.ok(actions.includes(a),a);
});
