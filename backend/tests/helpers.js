import http from 'node:http';
import app from '../src/app.js';
import {seed} from '../src/db/seed.js';
import {attachRealtime} from '../src/realtime/socket.js';
let server,wss,base;
export const PNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==','base64');
export const start=()=>new Promise(resolve=>{
seed();
server=http.createServer(app);
wss=attachRealtime(server);
server.listen(0,()=>{base=`http://127.0.0.1:${server.address().port}`;resolve()});
});
export const stop=()=>{
wss.clients.forEach(c=>c.terminate());
server.closeAllConnections();
return new Promise(resolve=>server.close(resolve));
};
export const url=path=>base+path;
export const call=async(path,{method='GET',body,token}={})=>{
const res=await fetch(base+path,{method,headers:{'Content-Type':'application/json',...(token&&{Authorization:`Bearer ${token}`})},body:body&&JSON.stringify(body)});
return {status:res.status,data:res.status===204?null:await res.json()};
};
export const login=async email=>(await call('/api/v1/auth/login',{method:'POST',body:{email,password:'Password123!'}})).data.token;
export const upload=async(path,files,token)=>{
const form=new FormData();
files.forEach(([buf,name])=>form.append('images',new Blob([buf]),name));
const res=await fetch(base+path,{method:'POST',headers:token?{Authorization:`Bearer ${token}`}:{},body:form});
return {status:res.status,data:await res.json()};
};
export function connect(token){
const ws=new WebSocket(`${base.replace('http','ws')}/ws?token=${token}`);
const events=[],waiters=[];
ws.onmessage=e=>{events.push(JSON.parse(e.data));[...waiters].forEach(w=>w())};
const opened=new Promise(resolve=>{ws.onopen=resolve});
const closed=new Promise(resolve=>{ws.onclose=e=>resolve(e.code)});
const take=name=>new Promise((resolve,reject)=>{
const timer=setTimeout(()=>reject(new Error(`timeout waiting for ${name}`)),3000);
const check=()=>{
const i=events.findIndex(e=>e.event===name);
if(i<0)return;
clearTimeout(timer);
waiters.splice(waiters.indexOf(check),1);
resolve(events.splice(i,1)[0]);
};
waiters.push(check);
check();
});
return {ws,opened,closed,take,send:o=>ws.send(JSON.stringify(o))};
}
export const acceptedOffer=async(listingId,amount=100)=>{
const buyer=await login('admin@vendo.test'),seller=await login('user@vendo.test');
const o=await call(`/api/v1/listings/${listingId}/offers`,{method:'POST',token:buyer,body:{type:'cash',amount}});
await call(`/api/v1/listings/${listingId}/offers/${o.data.id}`,{method:'PATCH',token:seller,body:{status:'accepted'}});
return o.data.id;
};
