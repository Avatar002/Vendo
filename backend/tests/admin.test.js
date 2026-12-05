import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {start,stop,call,login} from './helpers.js';
before(start);
after(stop);
const patchRole=async(id,role,who='admin')=>call(`/api/v1/admin/users/${id}/role`,{method:'PATCH',token:await login(`${who}@vendo.test`),body:{role}});
test('analytics require authentication and the admin role',async()=>{
assert.equal((await call('/api/v1/admin/stats')).status,401);
assert.equal((await call('/api/v1/admin/stats',{token:await login('staff@vendo.test')})).status,403);
});
test('analytics return metrics and chart series',async()=>{
const r=await call('/api/v1/admin/stats',{token:await login('admin@vendo.test')});
assert.equal(r.data.metrics.users,3);
assert.equal(r.data.metrics.activeListings,3);
assert.equal(r.data.metrics.openReports,0);
assert.deepEqual(r.data.charts.listingsByCategory.find(c=>c.label==='Electronics'),{label:'Electronics',value:2});
assert.equal(r.data.charts.listingsPerDay[0].value,3);
assert.ok(Array.isArray(r.data.charts.offersByStatus));
});
test('users are paginated without sensitive fields',async()=>{
const r=await call('/api/v1/admin/users?limit=2&page=2',{token:await login('admin@vendo.test')});
assert.equal(r.data.items.length,1);
assert.equal(r.data.total,3);
assert.equal(r.data.pages,2);
assert.equal('password_hash' in r.data.items[0],false);
});
test('users can be searched',async()=>{assert.equal((await call('/api/v1/admin/users?q=staff',{token:await login('admin@vendo.test')})).data.total,1)});
test('role changes apply immediately to existing tokens',async()=>{
const token=await login('user@vendo.test');
assert.equal((await call('/api/v1/moderation/reports',{token})).status,403);
assert.equal((await patchRole(3,'staff')).data.role,'staff');
assert.equal((await call('/api/v1/moderation/reports',{token})).status,200);
});
test('invalid role changes are rejected',async()=>{
assert.equal((await patchRole(3,'owner')).status,400);
assert.equal((await patchRole(1,'user')).status,400);
assert.equal((await patchRole(999,'user')).status,404);
assert.equal((await patchRole(3,'admin','staff')).status,403);
});
test('role changes are audited with before and after values',async()=>{
const token=await login('admin@vendo.test');
const r=await call('/api/v1/admin/audit-logs?action=user.role_change',{token});
assert.equal(r.data.total,1);
assert.equal(r.data.items[0].actor_name,'Admin');
assert.deepEqual(JSON.parse(r.data.items[0].details),{from:'user',to:'staff'});
assert.equal((await call('/api/v1/admin/audit-logs?limit=1',{token})).data.items.length,1);
});
