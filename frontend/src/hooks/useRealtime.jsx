import {createContext,useContext,useEffect,useRef,useState,useCallback} from 'react';
import {api,websocketEndpoint} from '../api.js';
import {useAuth} from './useAuth.jsx';
const Ctx=createContext(null);
export function RealtimeProvider({children}){
const {token,logout}=useAuth();
const [notifications,setNotifications]=useState([]);
const [connected,setConnected]=useState(false);
const [announcement,setAnnouncement]=useState('');
const socket=useRef(null);
const listeners=useRef(new Set());
useEffect(()=>{
if(!token){setNotifications([]);return}
let closed=false,attempt=0,timer;
const open=()=>{
const ws=new WebSocket(websocketEndpoint(token));
socket.current=ws;
ws.onopen=()=>{attempt=0;setConnected(true);api('/notifications',{token}).then(setNotifications)};
ws.onclose=e=>{
setConnected(false);
if(closed)return;
if(e.code===4401){logout();return}
const reconnect=()=>{if(!closed)timer=setTimeout(open,Math.min(1000*2**attempt++,15000))};
if(e.code===1006){
api('/users/me',{token}).then(reconnect).catch(error=>{
if(error.status===401)logout();
else reconnect();
});
return;
}
reconnect();
};
ws.onmessage=e=>{
const msg=JSON.parse(e.data);
if(msg.event==='notification'){setNotifications(n=>[msg.data,...n]);setAnnouncement(msg.data.body)}
listeners.current.forEach(fn=>fn(msg));
};
};
open();
return()=>{closed=true;clearTimeout(timer);socket.current?.close();socket.current=null};
},[token]);
const subscribe=useCallback(fn=>{listeners.current.add(fn);return()=>listeners.current.delete(fn)},[]);
const send=useCallback((offerId,body)=>{
if(socket.current?.readyState!==1)return false;
socket.current.send(JSON.stringify({type:'message',offer_id:offerId,body}));
return true;
},[]);
const markRead=useCallback(async()=>{
await api('/notifications/read',{method:'PATCH',token});
setNotifications(n=>n.map(x=>({...x,read:1})));
},[token]);
const unread=notifications.filter(n=>!n.read).length;
return <Ctx.Provider value={{notifications,unread,connected,subscribe,send,markRead}}>{children}<div className="sr-only" role="status" aria-live="polite">{announcement}</div></Ctx.Provider>;
}
export const useRealtime=()=>useContext(Ctx);
