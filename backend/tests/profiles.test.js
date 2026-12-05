import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {start,stop,call,login,acceptedOffer} from './helpers.js';
before(start);
after(stop);
const signup=(overrides={})=>call('/api/v1/auth/register',{method:'POST',body:{email:`u${Math.random().toString(36).slice(2)}@vendo.test`,name:'Mona',password:'Password123!',phone:'010 1234 5678',governorate:'Giza',city_area:'Dokki',bio:'Vintage collector',...overrides}});
const patch=(token,body)=>call('/api/v1/users/me',{method:'PATCH',token,body});
test('registration stores profile fields and normalizes the phone number',async()=>{
const r=await signup();
assert.equal(r.status,201);
assert.deepEqual([r.data.user.phone,r.data.user.governorate,r.data.user.city_area,r.data.user.bio,r.data.user.show_phone],['+201012345678','Giza','Dokki','Vintage collector',false]);
assert.equal('password_hash' in r.data.user,false);
});
test('registration requires a phone number and a governorate',async()=>{
assert.equal((await signup({phone:undefined})).status,400);
assert.equal((await signup({governorate:undefined})).status,400);
});
test('invalid profile values are rejected at registration',async()=>{
for(const bad of [{phone:'12345'},{phone:'0301234567'},{governorate:'Atlantis'},{bio:'x'.repeat(501)},{name:'   '},{show_phone:'yes'}])assert.equal((await signup(bad)).status,400,JSON.stringify(bad));
});
test('international phone numbers are accepted',async()=>{assert.equal((await signup({phone:'+44 20 7946 0958'})).data.user.phone,'+442079460958')});
test('users can read and update their own profile',async()=>{
const {data}=await signup();
assert.equal((await call('/api/v1/users/me')).status,401);
assert.equal((await call('/api/v1/users/me',{token:data.token})).data.email,data.user.email);
const r=await patch(data.token,{name:'Mona S',phone:'0121 234 5678',governorate:'Cairo',city_area:'Maadi',bio:'Updated'});
assert.equal(r.status,200);
assert.deepEqual([r.data.name,r.data.phone,r.data.governorate,r.data.city_area,r.data.bio],['Mona S','+201212345678','Cairo','Maadi','Updated']);
});
test('invalid or empty profile updates are rejected and protected fields are ignored',async()=>{
const {data}=await signup();
for(const bad of [{},{phone:'abc'},{governorate:'Nowhere'},{show_phone:'yes'},{name:''},{email:'x@vendo.test'},{role:'admin'}])assert.equal((await patch(data.token,bad)).status,400,JSON.stringify(bad));
assert.equal((await call('/api/v1/users/me',{token:data.token})).data.role,'user');
});
test('phone sharing needs a phone number and resets when the number is removed',async()=>{
const {data}=await signup();
assert.equal((await patch(data.token,{show_phone:true})).data.show_phone,true);
const cleared=await patch(data.token,{phone:null});
assert.equal(cleared.data.phone,null);
assert.equal(cleared.data.show_phone,false);
assert.equal((await patch(data.token,{show_phone:true})).status,400);
});
test('public profiles hide the phone unless the owner shares it and never expose email',async()=>{
const {data}=await signup({phone:'01112345678'});
const hidden=await call(`/api/v1/users/${data.user.id}`);
assert.equal(hidden.data.phone,null);
assert.equal(hidden.data.governorate,'Giza');
assert.equal('email' in hidden.data,false);
assert.equal('show_phone' in hidden.data,false);
await patch(data.token,{show_phone:true});
const shared=await call(`/api/v1/users/${data.user.id}`);
assert.equal(shared.data.phone,'+201112345678');
assert.equal('email' in shared.data,false);
});
test('owners see their own phone on their public profile',async()=>{
assert.equal((await call('/api/v1/users/3',{token:await login('user@vendo.test')})).data.phone,'+201234567890');
assert.equal((await call('/api/v1/users/3')).data.phone,null);
});
test('accepted offers share phone numbers between the participants only',async()=>{
const buyer=await login('admin@vendo.test'),seller=await login('user@vendo.test'),outsider=await login('staff@vendo.test');
const pending=await call('/api/v1/listings/2/offers',{method:'POST',token:buyer,body:{type:'cash',amount:100}});
assert.equal((await call('/api/v1/users/3',{token:buyer})).data.phone,null);
assert.equal((await call('/api/v1/offers',{token:buyer})).data[0].contact_phone,null);
const id=await acceptedOffer(1);
assert.equal((await call('/api/v1/users/3',{token:buyer})).data.phone,'+201234567890');
assert.equal((await call('/api/v1/users/1',{token:seller})).data.phone,'+201012345678');
assert.equal((await call('/api/v1/users/3',{token:outsider})).data.phone,null);
const asBuyer=await call('/api/v1/offers',{token:buyer});
assert.equal(asBuyer.data.find(o=>o.id===id).contact_phone,'+201234567890');
assert.equal(asBuyer.data.find(o=>o.id===pending.data.id).contact_phone,null);
assert.equal((await call('/api/v1/offers',{token:seller})).data.find(o=>o.id===id).contact_phone,'+201012345678');
});
test('login returns the profile and seeded accounts have contact details',async()=>{
for(const name of ['admin','staff','user']){
const r=await call('/api/v1/auth/login',{method:'POST',body:{email:`${name}@vendo.test`,password:'Password123!'}});
assert.match(r.data.user.phone,/^\+201\d{9}$/);
assert.ok(r.data.user.governorate&&r.data.user.city_area);
assert.equal(r.data.user.show_phone,false);
assert.equal('password_hash' in r.data.user,false);
}
});
