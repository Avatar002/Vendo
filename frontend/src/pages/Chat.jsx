import {useEffect,useRef,useState} from 'react';
import {Link,useParams} from 'react-router-dom';
import {api} from '../api.js';
import {useAuth} from '../hooks/useAuth.jsx';
import {useRealtime} from '../hooks/useRealtime.jsx';
export default function Chat(){
const offerId=Number(useParams().id),{user,token}=useAuth(),{subscribe,send,connected}=useRealtime();
const [messages,setMessages]=useState([]),[body,setBody]=useState(''),[error,setError]=useState('');
const end=useRef(null);
useEffect(()=>{api(`/offers/${offerId}/messages`,{token}).then(setMessages).catch(e=>setError(e.message))},[offerId,token,connected]);
useEffect(()=>subscribe(msg=>{
if(msg.event==='message'&&msg.data.offer_id===offerId)setMessages(m=>m.some(x=>x.id===msg.data.id)?m:[...m,msg.data]);
if(msg.event==='error')setError(msg.data.error);
}),[subscribe,offerId]);
useEffect(()=>{end.current?.scrollIntoView?.({block:'nearest'})},[messages]);
const submit=e=>{
e.preventDefault();
setError('');
if(!send(offerId,body))setError('Not connected. Reload the page to reconnect.');
else setBody('');
};
return <section className="chat"><h1>Negotiation for offer #{offerId}</h1><p><Link to="/offers">Back to offers</Link> · <span>{connected?'Live':'Offline'}</span></p>
<ol className="log" role="log" aria-live="polite" aria-label="Messages">{messages.map(m=><li key={m.id} className={m.sender_id===user.id?'mine':''}><strong>{m.sender_name}</strong><p>{m.body}</p><time dateTime={m.created_at}>{m.created_at}</time></li>)}<li ref={end}/></ol>
{error?<p role="alert">{error}</p>:null}
<form onSubmit={submit}><label>Message<textarea value={body} maxLength="1000" onChange={e=>setBody(e.target.value)} required/></label><button type="submit">Send</button></form></section>;
}
