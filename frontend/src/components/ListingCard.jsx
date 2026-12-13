import {Link} from 'react-router-dom';
import FavoriteButton from './FavoriteButton.jsx';
import TrustBadge from './TrustBadge.jsx';
import {formatMoney} from '../lib/value.js';
import {assetUrl} from '../api.js';
export default function ListingCard({item,categoryName}){
return <article className="ad">{item.featured?<span className="flag">Featured</span>:null}
<Link className="product-image" to={`/listings/${item.id}`}>
{item.images?.[0]?<img className="thumb" src={assetUrl(item.images[0])} alt={item.title} loading="lazy"/>:<div className="thumb-placeholder" aria-label="No product image">VENDO</div>}
</Link>
<div className="product-content">
<p className="product-category">{categoryName?`${categoryName} · `:''}{item.mode==='swap'?'Trade offer':'For sale'} · {item.condition}</p>
<h3><Link to={`/listings/${item.id}`}>{item.title}</Link></h3>
<p className="meta">{item.governorate}</p>
<div className="product-price-row">
<p className="price">{formatMoney(item.price,item.currency)}</p>
{item.original_price>item.price?<p className="original-price">{formatMoney(item.original_price,item.currency)}</p>:null}
</div>
{item.promo_percent?<span className="discount">Save {item.promo_percent}%</span>:null}
<div className="product-footer"><TrustBadge trust={item.seller_trust}/><FavoriteButton listing={item}/></div>
</div></article>;
}
