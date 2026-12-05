import {WebSocketServer} from 'ws';
import jwt from 'jsonwebtoken';
import {config} from '../config.js';
import {join,leave} from '../services/hub.js';
import {addMessage} from '../services/offers.js';
import {HttpError} from '../middleware/errors.js';
const reply=(ws,event,data)=>ws.send(JSON.stringify({event,data}));
export function attachRealtime(server){
const wss=new WebSocketServer({server,path:'/ws',maxPayload:4096});
wss.on('connection',(ws,req)=>{
let user;
try{user=jwt.verify(new URL(req.url,'http://localhost').searchParams.get('token')||'',config.jwtSecret)}
catch{ws.close(4401);return}
join(user.id,ws);
ws.on('close',()=>leave(user.id,ws));
ws.on('message',raw=>{
try{
const m=JSON.parse(raw);
if(m.type!=='message')throw new HttpError(400,'Unknown message type');
addMessage(Number(m.offer_id),user.id,m.body);
}catch(e){reply(ws,'error',{error:e.status?e.message:'Invalid message'})}
});
});
return wss;
}
