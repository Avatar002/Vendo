import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {start,stop,call,login,upload,connect,url,PNG} from './helpers.js';
before(start);
after(stop);
const listingBody={title:'Swap target',description:'Equal value',condition:'good',governorate:'Cairo',mode:'swap',price:200,currency:'USD',category_id:3};
test('favorites require authentication',async()=>{assert.equal((await call('/api/v1/favorites')).status,401)});
test('favorites can be added, listed and removed',async()=>{
const token=await login('user@vendo.test');
assert.equal((await call('/api/v1/favorites/1',{method:'PUT',token})).status,204);
const list=await call('/api/v1/favorites',{token});
assert.deepEqual(list.data.map(l=>l.id),[1]);
assert.ok(Array.isArray(list.data[0].images));
assert.equal((await call('/api/v1/favorites/1',{method:'DELETE',token})).status,204);
assert.equal((await call('/api/v1/favorites',{token})).data.length,0);
});
test('favoriting an unknown listing returns 404',async()=>{assert.equal((await call('/api/v1/favorites/999',{method:'PUT',token:await login('user@vendo.test')})).status,404)});
test('a new offer notifies the seller and notifications can be marked read',async()=>{
const buyer=await login('admin@vendo.test'),seller=await login('user@vendo.test');
const o=await call('/api/v1/listings/1/offers',{method:'POST',token:buyer,body:{type:'cash',amount:17000}});
assert.equal(o.status,201);
const n=await call('/api/v1/notifications',{token:seller});
assert.equal(n.data[0].type,'offer');
assert.equal(n.data[0].offer_id,o.data.id);
assert.equal(n.data[0].read,0);
assert.equal((await call('/api/v1/notifications/read',{method:'PATCH',token:seller})).status,204);
assert.ok((await call('/api/v1/notifications',{token:seller})).data.every(x=>x.read===1));
});
test('offers are listed only for their participants',async()=>{
assert.equal((await call('/api/v1/offers',{token:await login('admin@vendo.test')})).data.length,1);
assert.equal((await call('/api/v1/offers',{token:await login('user@vendo.test')})).data[0].listing_title,'iPhone 13 128GB');
assert.equal((await call('/api/v1/offers',{token:await login('staff@vendo.test')})).data.length,0);
});
test('accepting an equal swap marks both listings sold and rejects competing offers',async()=>{
const buyer=await login('admin@vendo.test'),seller=await login('user@vendo.test'),rival=await login('staff@vendo.test');
const mine=await call('/api/v1/listings',{method:'POST',token:buyer,body:listingBody});
const rivalOffer=await call('/api/v1/listings/2/offers',{method:'POST',token:rival,body:{type:'cash',amount:9000}});
const swap=await call('/api/v1/listings/2/offers',{method:'POST',token:buyer,body:{type:'swap',swap_listing_id:mine.data.id}});
assert.equal(swap.status,201);
const accepted=await call(`/api/v1/listings/2/offers/${swap.data.id}`,{method:'PATCH',token:seller,body:{status:'accepted'}});
assert.equal(accepted.data.status,'accepted');
assert.equal((await call('/api/v1/listings/2')).data.status,'sold');
assert.equal((await call(`/api/v1/listings/${mine.data.id}`)).data.status,'sold');
const rivalList=await call('/api/v1/offers',{token:rival});
assert.equal(rivalList.data.find(o=>o.id===rivalOffer.data.id).status,'rejected');
});
test('a resolved offer cannot be resolved again',async()=>{
const seller=await login('user@vendo.test');
const all=await call('/api/v1/offers',{token:seller});
const accepted=all.data.find(o=>o.status==='accepted');
assert.equal((await call(`/api/v1/listings/${accepted.listing_id}/offers/${accepted.id}`,{method:'PATCH',token:seller,body:{status:'rejected'}})).status,409);
});
test('participants exchange persisted messages over websockets',async()=>{
const buyer=connect(await login('admin@vendo.test')),seller=connect(await login('user@vendo.test'));
await Promise.all([buyer.opened,seller.opened]);
buyer.send({type:'message',offer_id:1,body:'Is it negotiable?'});
assert.equal((await seller.take('message')).data.body,'Is it negotiable?');
assert.equal((await buyer.take('message')).data.sender_name,'Admin');
assert.equal((await seller.take('notification')).data.type,'message');
const history=await call('/api/v1/offers/1/messages',{token:await login('user@vendo.test')});
assert.equal(history.data.length,1);
buyer.ws.close();
seller.ws.close();
});
test('outsiders cannot read or send messages on an offer',async()=>{
const staff=await login('staff@vendo.test');
assert.equal((await call('/api/v1/offers/1/messages',{token:staff})).status,403);
const socket=connect(staff);
await socket.opened;
socket.send({type:'message',offer_id:1,body:'hello'});
assert.equal((await socket.take('error')).data.error,'Forbidden');
socket.ws.close();
});
test('blank messages are rejected over websockets',async()=>{
const socket=connect(await login('admin@vendo.test'));
await socket.opened;
socket.send({type:'message',offer_id:1,body:'   '});
assert.equal((await socket.take('error')).data.error,'Message must be 1 to 1000 characters');
socket.ws.close();
});
test('websocket connections with an invalid token are closed',async()=>{assert.equal(await connect('bad-token').closed,4401)});
test('new offers are pushed to the seller in real time',async()=>{
const seller=connect(await login('user@vendo.test'));
await seller.opened;
await call('/api/v1/listings/3/offers',{method:'POST',token:await login('admin@vendo.test'),body:{type:'cash',amount:290,currency:'USD'}});
assert.match((await seller.take('notification')).data.body,/cash offer/);
seller.ws.close();
});
test('owners can upload valid images and they are served',async()=>{
const token=await login('user@vendo.test');
const r=await upload('/api/v1/listings/1/images',[[PNG,'a.png'],[PNG,'b.png']],token);
assert.equal(r.status,201);
assert.equal((await call('/api/v1/listings/1')).data.images.length,2);
const file=await fetch(url(r.data.images[0]));
assert.equal(file.status,200);
assert.match(file.headers.get('content-type'),/image\/png/);
});
test('files that are not real images are rejected',async()=>{assert.equal((await upload('/api/v1/listings/3/images',[[Buffer.from('<script>alert(1)</script>'),'x.png']],await login('user@vendo.test'))).status,400)});
test('oversized images are rejected with 413',async()=>{assert.equal((await upload('/api/v1/listings/3/images',[[Buffer.concat([PNG,Buffer.alloc(2000)]),'big.png']],await login('user@vendo.test'))).status,413)});
test('uploads beyond the per-listing limit are rejected',async()=>{assert.equal((await upload('/api/v1/listings/1/images',[[PNG,'c.png'],[PNG,'d.png']],await login('user@vendo.test'))).status,400)});
test('only the owner or moderators can upload images',async()=>{
assert.equal((await upload('/api/v1/listings/3/images',[[PNG,'a.png']],await login('admin@vendo.test'))).status,201);
const outsider=await call('/api/v1/auth/register',{method:'POST',body:{email:'o@vendo.test',name:'O',password:'Password123!',phone:'01012345678',governorate:'Cairo'}});
assert.equal((await upload('/api/v1/listings/3/images',[[PNG,'a.png']],outsider.data.token)).status,403);
});
test('image upload requires authentication',async()=>{assert.equal((await upload('/api/v1/listings/3/images',[[PNG,'a.png']])).status,401)});
