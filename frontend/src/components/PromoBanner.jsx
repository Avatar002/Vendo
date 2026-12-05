import {Link} from 'react-router-dom';
import {formatMoney} from '../lib/value.js';
import {assetUrl} from '../api.js';

export default function PromoBanner({item}) {
  if(!item)return null;
  return <section className="promo-banner" aria-label={`${item.title} promotion`}>
    <div className="promo-copy">
      {item.promo_percent?<span className="promo-kicker">Limited deal · {item.promo_percent}% off</span>:<span className="promo-kicker">Marketplace feature</span>}
      <h2>{item.title}</h2>
      <p>{item.description}</p>
      {item.original_price>item.price?<div className="promo-prices">
        {item.original_price>item.price?<span className="promo-original">{formatMoney(item.original_price,item.currency)}</span>:null}
        <strong>{formatMoney(item.price,item.currency)}</strong>
      </div>:null}
      <Link className="promo-action" to={`/listings/${item.id}`}>View deal</Link>
    </div>
    {item.images?.[0]?<img src={assetUrl(item.images[0])} alt="" loading="eager"/>:<div className="promo-placeholder">VENDO</div>}
  </section>;
}
