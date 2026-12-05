import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {api} from '../api.js';
import {useAuth} from '../hooks/useAuth.jsx';
import {isEqualValue} from '../lib/value.js';
export default function OfferForm({listing}){
const {user,token}=useAuth();
const [type,setType]=useState('cash');
const [amount,setAmount]=useState(''),[currency,setCurrency]=useState('EGP'),[swapId,setSwapId]=useState('');
const [mine,setMine]=useState([]),[error,setError]=useState(''),[sent,setSent]=useState(false);
useEffect(()=>{api(`/listings?seller_id=${user.id}&limit=50`).then(d=>setMine(d.items.filter(i=>isEqualValue(i.price_egp,listing.price_egp))))},[user.id,listing.price_egp]);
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
:<label>Your listing (within 5% of this value)<select value={swapId} onChange={e=>setSwapId(e.target.value)} required><option value="">Choose a listing</option>{mine.map(m=><option key={m.id} value={m.id}>{m.title}</option>)}</select></label>}
{error?<p role="alert">{error}</p>:null}<button type="submit">Send offer</button></form>;
}
