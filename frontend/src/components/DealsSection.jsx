import {Link} from 'react-router-dom';
import {formatMoney} from '../lib/value.js';
import {assetUrl} from '../api.js';

export default function DealsSection({items=[]}) {
  if(!items.length)return null;
  return <section className="deals-section" aria-labelledby="deals-heading">
    <div className="deals-heading">
      <div><span>Today&apos;s offers</span><h2 id="deals-heading">Special deals</h2></div>
      <Link to="/">Browse all listings</Link>
    </div>
    <div className="deal-grid">
      {items.map(item=>(
        <Link className="deal-card" key={item.id} to={`/listings/${item.id}`}>
          <div className="deal-image">
            {item.images?.[0]?<img src={assetUrl(item.images[0])} alt="" loading="lazy"/>:<span>VENDO</span>}
            {item.promo_percent?<b>Save {item.promo_percent}%</b>:null}
          </div>
          <div className="deal-copy">
            <h3>{item.title}</h3>
            <p>{item.description}</p>
            <div><strong>{formatMoney(item.price,item.currency)}</strong>{item.original_price>item.price?<s>{formatMoney(item.original_price,item.currency)}</s>:null}</div>
          </div>
        </Link>
      ))}
    </div>
  </section>;
}
