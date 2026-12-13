import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {api} from '../api.js';
import {useAuth} from '../hooks/useAuth.jsx';
import {isEqualValue} from '../lib/value.js';
export default function OfferForm({listing}){
const {user,token}=useAuth();
const [type,setType]=useState('cash');
const [amount,setAmount]=useState(''),[currency,setCurrency]=useState('EGP'),[swapId,setSwapId]=useState('');
const [mine,setMine]=useState([]),[loadingMine,setLoadingMine]=useState(false),[mineError,setMineError]=useState('');
const [error,setError]=useState(''),[sent,setSent]=useState(false);
useEffect(()=>{
if(type!=='swap')return;
let current=true;
const loadMine=async()=>{
setMine([]);
setMineError('');
setLoadingMine(true);
try{
const items=[];
let page=1,pages=1;
while(page<=pages){
const data=await api(`/listings/mine?limit=50&page=${page}`,{token});
if(!Array.isArray(data.items))throw new Error('Your listings could not be loaded.');
items.push(...data.items);
pages=Math.max(1,Number(data.pages)||1);
page++;
}
const targetValue=Number(listing.price_egp);
if(current)setMine(items.filter(item=>item.status==='active'
&&Number(item.id)!==Number(listing.id)
&&Number.isFinite(Number(item.price_egp))
&&Number.isFinite(targetValue)
&&isEqualValue(Number(item.price_egp),targetValue)));
}catch(loadError){
if(current)setMineError(loadError.message||'Your listings could not be loaded.');
}finally{
if(current)setLoadingMine(false);
}
};
loadMine();
return()=>{current=false};
},[type,user.id,token,listing.id,listing.price_egp]);
const submit=async e=>{
e.preventDefault();
setError('');
try{
await api(`/listings/${listing.id}/offers`,{method:'POST',token,body:type==='cash'?{type,amount:Number(amount),currency}:{type,swap_listing_id:Number(swapId)}});
setSent(true);
}catch(err){setError(err.message)}
};
if(sent)return <p role="status">Offer sent. Track it on <Link to="/offers">your offers page</Link>.</p>;
return <form className="panel" onSubmit={submit}><h2>Make an offer</h2>
<fieldset><legend>Offer type</legend>
<label className="inline"><input type="radio" name="type" checked={type==='cash'} onChange={()=>setType('cash')}/>Cash</label>
<label className="inline"><input type="radio" name="type" checked={type==='swap'} onChange={()=>setType('swap')}/>Equal-value swap</label></fieldset>
{type==='cash'?<><label>Amount<input type="number" min="1" value={amount} onChange={e=>setAmount(e.target.value)} required/></label>
<label>Currency<select value={currency} onChange={e=>setCurrency(e.target.value)}><option>EGP</option><option>USD</option></select></label></>
:<div>
<label htmlFor="swap-listing">Your listing (within 5% of this value)</label>
{loadingMine?<p role="status">Loading your active listings…</p>:null}
{mineError?<p role="alert">Could not load your listings: {mineError}</p>:null}
{!loadingMine&&!mineError&&!mine.length?<p role="status">No active listing is within 5% of this item’s value. Create or edit an active listing with a closer value to offer a swap.</p>:null}
{mine.length?<select id="swap-listing" value={swapId} onChange={e=>setSwapId(e.target.value)} required><option value="">Choose a listing</option>{mine.map(m=><option key={m.id} value={m.id}>{m.title}</option>)}</select>:null}
</div>}
{error?<p role="alert">{error}</p>:null}<button type="submit">Send offer</button></form>;
}
