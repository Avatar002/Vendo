import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {start,stop,call,login,acceptedOffer} from './helpers.js';
before(start);
after(stop);
let offerId;
test('pending offers cannot be reviewed',async()=>{
const buyer=await login('admin@vendo.test');
const o=await call('/api/v1/listings/2/offers',{method:'POST',token:buyer,body:{type:'cash',amount:50}});
assert.equal((await call(`/api/v1/offers/${o.data.id}/reviews`,{method:'POST',token:buyer,body:{rating:5}})).status,409);
});
test('the buyer can review the seller after acceptance',async()=>{
offerId=await acceptedOffer(1);
const r=await call(`/api/v1/offers/${offerId}/reviews`,{method:'POST',token:await login('admin@vendo.test'),body:{rating:5,body:'Great seller'}});
assert.equal(r.status,201);
assert.equal(r.data.reviewee_id,3);
});
test('duplicate reviews are rejected',async()=>{assert.equal((await call(`/api/v1/offers/${offerId}/reviews`,{method:'POST',token:await login('admin@vendo.test'),body:{rating:4}})).status,409)});
test('ratings must be whole numbers from 1 to 5',async()=>{
const seller=await login('user@vendo.test');
assert.equal((await call(`/api/v1/offers/${offerId}/reviews`,{method:'POST',token:seller,body:{rating:6}})).status,400);
assert.equal((await call(`/api/v1/offers/${offerId}/reviews`,{method:'POST',token:seller,body:{rating:3.5}})).status,400);
});
test('non-participants cannot review',async()=>{assert.equal((await call(`/api/v1/offers/${offerId}/reviews`,{method:'POST',token:await login('staff@vendo.test'),body:{rating:5}})).status,403)});
test('the seller can review the buyer',async()=>{
const r=await call(`/api/v1/offers/${offerId}/reviews`,{method:'POST',token:await login('user@vendo.test'),body:{rating:4}});
assert.equal(r.status,201);
assert.equal(r.data.reviewee_id,1);
});
test('profiles expose trust data and public reviews without private fields',async()=>{
const r=await call('/api/v1/users/3');
assert.equal(r.status,200);
assert.equal(r.data.trust.count,1);
assert.equal(r.data.trust.average,5);
assert.equal(r.data.trust.badge,'Building');
assert.equal(r.data.reviews[0].reviewer_name,'Admin');
assert.equal('email' in r.data,false);
});
test('users without reviews are badged New',async()=>{
const r=await call('/api/v1/users/2');
assert.equal(r.data.trust.badge,'New');
assert.equal(r.data.trust.count,0);
});
test('listings carry the seller trust summary',async()=>{
assert.equal((await call('/api/v1/listings/2')).data.seller_trust.count,1);
assert.equal((await call('/api/v1/listings')).data.items[0].seller_trust.count,1);
});
test('offers report whether the current user already reviewed',async()=>{
const r=await call('/api/v1/offers',{token:await login('admin@vendo.test')});
assert.equal(r.data.find(o=>o.id===offerId).reviewed,1);
assert.equal(r.data.find(o=>o.status==='pending').reviewed,0);
});
test('unknown profiles return 404',async()=>{assert.equal((await call('/api/v1/users/999')).status,404)});
