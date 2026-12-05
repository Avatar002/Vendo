import {useEffect,useState} from 'react';
import {useParams} from 'react-router-dom';
import {api} from '../api.js';
import {useAuth} from '../hooks/useAuth.jsx';
import TrustBadge from '../components/TrustBadge.jsx';
import ReportButton from '../components/ReportButton.jsx';
import ListingCard from '../components/ListingCard.jsx';
export default function Profile(){
const {id}=useParams(),{user,token}=useAuth();
const [profile,setProfile]=useState(null),[listings,setListings]=useState([]),[error,setError]=useState('');
useEffect(()=>{
api(`/users/${id}`,{token}).then(setProfile).catch(e=>setError(e.message));
api(`/listings?seller_id=${id}&limit=50`).then(d=>setListings(d.items));
},[id,token]);
if(error)return <p role="alert">{error}</p>;
if(!profile)return <p aria-live="polite">Loading…</p>;
const place=[profile.city_area,profile.governorate].filter(Boolean).join(', ');
return <section><h1>{profile.name}</h1><TrustBadge trust={profile.trust}/>
<p className="meta">Trust score {profile.trust.score}/100 · Member since {profile.created_at.slice(0,10)}</p>
{place?<p>{place}</p>:null}
{profile.bio?<p>{profile.bio}</p>:null}
{profile.phone?<p>Phone: <a href={`tel:${profile.phone}`}>{profile.phone}</a></p>:null}
{user&&user.id!==profile.id?<ReportButton targetType="user" targetId={profile.id}/>:null}
<h2>Reviews</h2>{profile.reviews.length?<ul className="offer-list">{profile.reviews.map(r=><li key={r.id} className="offer"><div><p><strong>{r.rating}/5</strong> from {r.reviewer_name}</p>{r.body?<p>{r.body}</p>:null}</div></li>)}</ul>:<p>No reviews yet.</p>}
<h2>Active listings</h2>{listings.length?<div className="grid">{listings.map(l=><ListingCard key={l.id} item={l}/>)}</div>:<p>No active listings.</p>}</section>;
}
