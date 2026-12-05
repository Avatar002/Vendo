import {useEffect,useState} from 'react';
import {api} from '../api.js';
import {useAuth} from '../hooks/useAuth.jsx';
import {useFavorites} from '../hooks/useFavorites.jsx';
import ListingCard from '../components/ListingCard.jsx';
export default function Favorites(){
const {token}=useAuth(),{ids}=useFavorites();
const [items,setItems]=useState([]),[error,setError]=useState('');
useEffect(()=>{api('/favorites',{token}).then(setItems).catch(e=>setError(e.message))},[token]);
const shown=items.filter(i=>ids.has(i.id));
return <section><h1>Saved listings</h1>{error?<p role="alert">{error}</p>:null}{shown.length?<div className="grid">{shown.map(i=><ListingCard key={i.id} item={i}/>)}</div>:<p>Nothing saved yet.</p>}</section>;
}
