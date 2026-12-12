import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {api} from '../api.js';
import {useListings} from '../hooks/useListings.js';
import ListingCard from '../components/ListingCard.jsx';
import PromoBanner from '../components/PromoBanner.jsx';
import Pager from '../components/Pager.jsx';
import {GOVERNORATES,CONDITIONS} from '../lib/options.js';
import DealsSection from '../components/DealsSection.jsx';
import SampleShowcase from '../components/SampleShowcase.jsx';

const initial={q:'',category_id:'',mode:'',governorate:'',condition:'',min_price:'',max_price:'',sort:'newest',page:1};

export default function Listings(){
  const [filters,setFilters]=useState(initial),[cats,setCats]=useState([]);
  useEffect(()=>{api('/categories').then(setCats).catch(()=>setCats([]))},[]);
  const query=Object.fromEntries(Object.entries(filters).filter(([,v])=>v!==''));
  const {items,pages,loading,error}=useListings(query);
  const set=(k,v)=>setFilters(f=>({...f,[k]:v,page:1}));
  const bind=k=>({value:filters[k],onChange:e=>set(k,e.target.value)});
  const promoted=items.find(item=>item.featured&&item.images?.length)||items.find(item=>item.featured)||items[0];

  return <section className="storefront">
    <div className="store-hero">
      <PromoBanner item={promoted}/>
      <aside className="hero-side">
        <div className="side-card"><h3>Trade safely</h3><p>Negotiate in marketplace chat and review seller trust.</p><Link to="/offers">View marketplace offers →</Link></div>
        <div className="side-card"><h3>Manage your store</h3><p>Use your dashboard to sell or trade items securely.</p><Link to="/dashboard">Open dashboard →</Link></div>
      </aside>
    </div>
    <SampleShowcase/>

    <nav className="category-strip" aria-label="Marketplace categories">
      <button type="button" className="category-chip" aria-pressed={!filters.category_id} onClick={()=>set('category_id','')}><span>All Listings</span></button>
      {cats.filter(c=>typeof c?.name==='string'&&c.name.trim()).map(c=><button key={c.id} type="button" className="category-chip" aria-label={`Filter by ${c.name}`} aria-pressed={String(filters.category_id)===String(c.id)} onClick={()=>set('category_id',String(c.id))}><span>{c.name.trim()}</span></button>)}
    </nav>

    <div className="catalog-toolbar"><h1>Marketplace</h1><span className="result-count">{loading?'Loading listings…':`${items.length} listings`}</span></div>
    <form className="filters" role="search" onSubmit={e=>e.preventDefault()}>
      <label>Search
        <input {...bind('q')} placeholder="Search titles or descriptions"/>
      </label>
      <label>Category
        <select {...bind('category_id')}><option value="">All categories</option>{cats.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>
      </label>
      <label>Listing type
        <select {...bind('mode')}><option value="">Buy or trade</option><option value="sell">For sale</option><option value="swap">Trade</option></select>
      </label>
      <label>Sort
        <select {...bind('sort')}><option value="newest">Newest</option><option value="price_asc">Price low to high</option><option value="price_desc">Price high to low</option></select>
      </label>
      <div className="filters-details">
        <label>Governorate<select {...bind('governorate')}><option value="">All locations</option>{GOVERNORATES.map(g=><option key={g}>{g}</option>)}</select></label>
        <label>Condition<select {...bind('condition')}><option value="">Any condition</option>{CONDITIONS.map(c=><option key={c}>{c}</option>)}</select></label>
        <label>Min price (EGP)<input type="number" min="0" {...bind('min_price')}/></label>
        <label>Max price (EGP)<input type="number" min="0" {...bind('max_price')}/></label>
      </div>
      <button type="button" className="secondary" onClick={()=>setFilters(initial)}>Clear filters</button>
    </form>

    {error?<p role="alert">{error}</p>:null}
    {loading?<p aria-live="polite" className="empty-state">Loading listings…</p>:items.length?<div className="grid">{items.map(i=><ListingCard key={i.id} item={i}/>)}</div>:<div className="empty-state"><h2>No listings found</h2><p>Try clearing a filter or searching for something else.</p></div>}
    {!loading&&items.length?<DealsSection items={items.filter(item=>item.mode==='sell'&&item.original_price>item.price)}/>:null}
    <Pager page={filters.page} pages={pages} onChange={p=>setFilters(f=>({...f,page:p}))}/>
  </section>;
}
