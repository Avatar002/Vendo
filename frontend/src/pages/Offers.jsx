import {useCallback,useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {api} from '../api.js';
import {useAuth} from '../hooks/useAuth.jsx';
import {useRealtime} from '../hooks/useRealtime.jsx';
import ReviewForm from '../components/ReviewForm.jsx';
import {formatMoney} from '../lib/value.js';
function OfferRow({offer,userId,onAct,onChanged}){
const seller=offer.seller_id===userId;
const other=seller?{id:offer.buyer_id,name:offer.buyer_name}:{id:offer.seller_id,name:offer.seller_name};
const what=offer.type==='swap'?`Swap for "${offer.swap_title}"`:formatMoney(offer.amount,'EGP');
return <li className="offer"><div><h3><Link to={`/listings/${offer.listing_id}`}>{offer.listing_title}</Link></h3>
<p className="meta">{seller?'From':'To'} <Link to={`/users/${other.id}`}>{other.name}</Link></p><p>{what}</p>{offer.contact_phone?<p>Contact: <a href={`tel:${offer.contact_phone}`}>{offer.contact_phone}</a></p>:null}</div>
<div className="actions"><span className={`badge ${offer.status}`}>{offer.status}</span>
{offer.status==='pending'&&seller?<><button onClick={()=>onAct(offer,'accepted')}>Accept</button><button className="secondary" onClick={()=>onAct(offer,'rejected')}>Reject</button></>:null}
{offer.status==='pending'&&!seller?<button className="secondary" onClick={()=>onAct(offer,'cancelled')}>Cancel</button>:null}
<Link className="button secondary" to={`/offers/${offer.id}/chat`}>Chat</Link></div>
{offer.status==='accepted'&&!offer.reviewed?<ReviewForm offerId={offer.id} counterpart={other.name} onDone={onChanged}/>:null}</li>;
}
export default function Offers(){
const {user,token}=useAuth(),{notifications}=useRealtime();
const [offers,setOffers]=useState([]),[error,setError]=useState('');
const load=useCallback(()=>api('/offers',{token}).then(setOffers).catch(e=>setError(e.message)),[token]);
useEffect(()=>{load()},[load,notifications.length]);
const act=async(offer,status)=>{
setError('');
try{await api(`/listings/${offer.listing_id}/offers/${offer.id}`,{method:'PATCH',token,body:{status}});await load()}
catch(e){setError(e.message)}
};
const rows=list=>list.length?<ul className="offer-list">{list.map(o=><OfferRow key={o.id} offer={o} userId={user.id} onAct={act} onChanged={load}/>)}</ul>:null;
const received=offers.filter(o=>o.seller_id===user.id),sent=offers.filter(o=>o.seller_id!==user.id);
return <section><h1>Offers</h1>{error?<p role="alert">{error}</p>:null}
<h2>Received</h2>{rows(received)||<p>No offers received.</p>}
<h2>Sent</h2>{rows(sent)||<p>No offers sent.</p>}</section>;
}
