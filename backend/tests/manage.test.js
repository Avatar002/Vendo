import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {start,stop,call,login,acceptedOffer} from './helpers.js';
before(start);
after(stop);
const find=async q=>(await call(`/api/v1/listings?${q}`)).data.total;
test('browse filters by category',async()=>{assert.equal(await find('category_id=3'),1)});
test('browse filters by governorate and condition',async()=>{
assert.equal(await find('governorate=Giza'),1);
assert.equal(await find('condition=like%20new'),1);
});
test('browse filters by price range in EGP',async()=>{assert.equal(await find('min_price=12000&max_price=16000'),1)});
test('owners can edit their listings and prices are reconverted',async()=>{
const r=await call('/api/v1/listings/1',{method:'PATCH',token:await login('user@vendo.test'),body:{title:'iPhone 13 Pro',price:400,currency:'USD'}});
assert.equal(r.status,200);
assert.equal(r.data.title,'iPhone 13 Pro');
assert.equal(r.data.price_egp,20000);
});
test('only the owner can edit',async()=>{
assert.equal((await call('/api/v1/listings/1',{method:'PATCH',token:await login('admin@vendo.test'),body:{title:'x'}})).status,403);
assert.equal((await call('/api/v1/listings/1',{method:'PATCH',token:await login('staff@vendo.test'),body:{title:'x'}})).status,403);
assert.equal((await call('/api/v1/listings/1',{method:'PATCH',body:{title:'x'}})).status,401);
});
test('invalid or empty edits are rejected',async()=>{
const token=await login('user@vendo.test');
assert.equal((await call('/api/v1/listings/1',{method:'PATCH',token,body:{price:-5}})).status,400);
assert.equal((await call('/api/v1/listings/1',{method:'PATCH',token,body:{}})).status,400);
});
test('sold listings cannot be edited',async()=>{
await acceptedOffer(3);
assert.equal((await call('/api/v1/listings/3',{method:'PATCH',token:await login('user@vendo.test'),body:{title:'x'}})).status,409);
});
test('my listings include every non-removed status and are paginated',async()=>{
const token=await login('user@vendo.test');
const r=await call('/api/v1/listings/mine?limit=2',{token});
assert.equal(r.data.total,3);
assert.equal(r.data.pages,2);
assert.deepEqual(r.data.summary,{total:3,active:2,sold:1,trading:1});
assert.ok((await call('/api/v1/listings/mine?limit=50',{token})).data.items.some(l=>l.status==='sold'));
assert.equal((await call('/api/v1/listings/mine')).status,401);
});
test('deleted listings leave my listings',async()=>{
const token=await login('user@vendo.test');
await call('/api/v1/listings/2',{method:'DELETE',token});
assert.equal((await call('/api/v1/listings/mine',{token})).data.total,2);
});
