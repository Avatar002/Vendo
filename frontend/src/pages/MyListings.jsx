import {useCallback,useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {api,assetUrl} from '../api.js';
import {useAuth} from '../hooks/useAuth.jsx';
import Pager from '../components/Pager.jsx';
import {formatMoney} from '../lib/value.js';

export default function MyListings(){
  const {token}=useAuth();
  const [page,setPage]=useState(1),[data,setData]=useState({items:[],pages:1}),[offers,setOffers]=useState([]);
  const [error,setError]=useState('');
  const [filter,setFilter]=useState('all');
  const load=useCallback(()=>Promise.all([
    api(`/listings/mine?page=${page}&limit=10`,{token}),
    api('/offers',{token}).catch(()=>[])
  ]).then(([listings,offerItems])=>{setData(listings);setOffers(offerItems)}).catch(e=>setError(e.message)),[page,token]);
  useEffect(()=>{load()},[load]);
  const remove=async l=>{
    if(!window.confirm(`Delete "${l.title}"?`))return;
    setError('');
    try{await api(`/listings/${l.id}`,{method:'DELETE',token});await load()}
    catch(e){setError(e.message)}
  };
  const items=data.items||[];
  const counts={
    total:data.summary?.total??data.total??items.length,
    active:data.summary?.active??items.filter(l=>l.status==='active').length,
    sold:data.summary?.sold??items.filter(l=>l.status==='sold'||l.status==='traded').length,
    trading:data.summary?.trading??items.filter(l=>l.mode==='swap').length
  };
  const visible=filter==='all'?items:items.filter(l=>filter==='trading'?l.mode==='swap':filter==='sold'?l.status==='sold'||l.status==='traded':l.status===filter);

  return <section className="dashboard">
    <header className="dashboard-heading"><div><span>Seller dashboard</span><h1>My listings</h1></div><Link className="button" to="/sell">Create a new offer</Link></header>
    {error?<p role="alert">{error}</p>:null}
    <div className="metric-grid">
      <article><span>Total listings</span><strong>{counts.total}</strong></article>
      <article><span>Active offers</span><strong>{counts.active}</strong></article>
      <article><span>Sold or traded</span><strong>{counts.sold}</strong></article>
      <article><span>Trading offers</span><strong>{counts.trading}</strong></article>
    </div>
    <div className="dashboard-layout">
      <section className="dashboard-listings">
        <div className="dashboard-tabs" role="tablist" aria-label="Listing filters">
          {[['all','All'],['active','Active'],['sold','Sold'],['trading','Trading']].map(([key,label])=><button key={key} type="button" role="tab" aria-selected={filter===key} className={filter===key?'selected':''} onClick={()=>setFilter(key)}>{label}</button>)}
        </div>
        {visible.length?<div className="listing-manager">{visible.map(l=><article className="managed-listing" key={l.id}>
          {l.images?.[0]?<img src={assetUrl(l.images[0])} alt="" loading="lazy"/>:<div className="managed-placeholder">VENDO</div>}
          <div className="managed-info">
            <div><span className={`status status-${l.status}`}>{l.status}</span>{l.mode==='swap'?<span className="status status-trade">Trade</span>:null}</div>
            <h2>{l.status==='active'?<Link to={`/listings/${l.id}`}>{l.title}</Link>:l.title}</h2>
            <p>{formatMoney(l.price,l.currency)} · {l.mode==='swap'?'Open to exchange':'Cash sale'}</p>
          </div>
          <div className="managed-actions">
            {l.status==='active'?<Link className="button secondary" to={`/listings/${l.id}/edit`}>Edit</Link>:null}
            <button className="secondary" onClick={()=>remove(l)}>Delete</button>
          </div>
        </article>)}</div>:<div className="empty-state"><h2>No listings in this view</h2><p><Link to="/sell">Create a selling or trading offer</Link>.</p></div>}
        <Pager page={page} pages={data.pages} onChange={setPage}/>
      </section>
      <aside className="activity-panel"><h2>Recent activity</h2>
        {offers.length?offers.slice(0,5).map(o=><Link key={o.id} to={`/offers/${o.id}/chat`}><strong>{o.listing_title}</strong><span>{o.status} · {o.type==='swap'?'Trade proposal':'Cash offer'}</span></Link>):<p>No offer activity yet.</p>}
      </aside>
    </div>
  </section>;
}
