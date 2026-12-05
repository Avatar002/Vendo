import {useEffect,useState} from 'react';
import {useNavigate,useParams} from 'react-router-dom';
import {api} from '../api.js';
import {useAuth} from '../hooks/useAuth.jsx';
import ListingForm from '../components/ListingForm.jsx';
export default function EditListing(){
const {id}=useParams(),{token}=useAuth(),nav=useNavigate();
const [listing,setListing]=useState(null),[error,setError]=useState('');
useEffect(()=>{api(`/listings/${id}`).then(setListing).catch(e=>setError(e.message))},[id]);
const submit=async values=>{
setError('');
try{await api(`/listings/${id}`,{method:'PATCH',token,body:values});nav(`/listings/${id}`)}
catch(err){setError(err.message)}
};
if(!listing)return error?<p role="alert">{error}</p>:<p aria-live="polite">Loading…</p>;
return <ListingForm title="Edit listing" initial={listing} submitLabel="Save changes" onSubmit={submit} error={error}/>;
}
