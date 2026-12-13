import {useEffect,useState} from 'react';
import {Link,useParams} from 'react-router-dom';
import {api,assetUrl} from '../api.js';
import {useAuth} from '../hooks/useAuth.jsx';
import FavoriteButton from '../components/FavoriteButton.jsx';
import OfferForm from '../components/OfferForm.jsx';
import ReportButton from '../components/ReportButton.jsx';
import TrustBadge from '../components/TrustBadge.jsx';
import {formatMoney} from '../lib/value.js';
export default function ListingDetail(){
const {id}=useParams(),{user}=useAuth();
const [listing,setListing]=useState(null),[categories,setCategories]=useState([]),[error,setError]=useState('');
useEffect(()=>{api(`/listings/${id}`).then(setListing).catch(e=>setError(e.message))},[id]);
useEffect(()=>{api('/categories').then(value=>setCategories(Array.isArray(value)?value:[])).catch(()=>setCategories([]))},[]);
if(error)return <p role="alert">{error}</p>;
if(!listing)return <p aria-live="polite">Loading…</p>;
const own=user?.id===listing.seller_id;
const categoryName=categories.find(category=>String(category.id)===String(listing.category_id))?.name;
return <article className="detail"><div className="gallery">{listing.images.map(src=><img key={src} src={assetUrl(src)} alt={listing.title}/>)}</div>
<div className="detail-info"><h1>{listing.title}</h1>
<p className="meta">{categoryName?`${categoryName} · `:''}{listing.governorate} · {listing.condition} · {listing.mode==='swap'?'Equal swap':'For sale'} · Seller <Link to={`/users/${listing.seller_id}`}>{listing.seller_name}</Link></p>
<TrustBadge trust={listing.seller_trust}/>
<p className="price">{formatMoney(listing.price,listing.currency)} {listing.original_price>listing.price?<span className="original-price">{formatMoney(listing.original_price,listing.currency)}</span>:null}</p>
{listing.promo_percent?<p className="discount">Save {listing.promo_percent}%</p>:null}
<p>{listing.description}</p>
{listing.mode==='swap'&&listing.trade_details?<section><h2>Looking for</h2><p>{listing.trade_details}</p>{listing.trade_value>0?<p>Additional value offered: {formatMoney(listing.trade_value,listing.currency)}</p>:null}</section>:null}
{listing.status!=='active'?<p className="stamp" role="status">{listing.status==='sold'?'Sold':'Unavailable'}</p>:null}
<div className="actions"><FavoriteButton listing={listing}/>{own&&listing.status==='active'?<Link className="button secondary" to={`/listings/${listing.id}/edit`}>Edit listing</Link>:null}{user&&!own?<ReportButton targetType="listing" targetId={listing.id}/>:null}</div>
{listing.status==='active'&&!own?(user?<OfferForm listing={listing}/>:<p><Link to="/login">Sign in</Link> to make an offer.</p>):null}
{own?<p><Link to="/offers">Manage offers on your listings</Link></p>:null}</div></article>;
}
