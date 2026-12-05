import {useState} from 'react';
import {api} from '../api.js';
import {useAuth} from '../hooks/useAuth.jsx';
const LABELS=['1 – Poor','2 – Fair','3 – Good','4 – Very good','5 – Excellent'];
export default function ReviewForm({offerId,counterpart,onDone}){
const {token}=useAuth();
const [rating,setRating]=useState('5'),[body,setBody]=useState(''),[error,setError]=useState('');
const submit=async e=>{
e.preventDefault();
setError('');
try{await api(`/offers/${offerId}/reviews`,{method:'POST',token,body:{rating:Number(rating),body}});onDone()}
catch(err){setError(err.message)}
};
return <form className="inline-form review" onSubmit={submit}><h4>Rate your deal with {counterpart}</h4>
<label>Rating<select value={rating} onChange={e=>setRating(e.target.value)}>{LABELS.map((l,i)=><option key={l} value={i+1}>{l}</option>)}</select></label>
<label>Comment (optional)<textarea value={body} maxLength="500" onChange={e=>setBody(e.target.value)}/></label>
{error?<p role="alert">{error}</p>:null}<button type="submit">Submit review</button></form>;
}
