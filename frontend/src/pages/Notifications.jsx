import {Link} from 'react-router-dom';
import {useRealtime} from '../hooks/useRealtime.jsx';
export default function Notifications(){
const {notifications,unread,markRead}=useRealtime();
return <section><h1>Notifications</h1><button disabled={!unread} onClick={markRead}>Mark all read</button>
{notifications.length?<ul className="offer-list">{notifications.map(n=><li key={n.id} className="offer"><div><p>{n.read?null:<span className="badge pending">New</span>} {n.body}</p><time className="meta" dateTime={n.created_at}>{n.created_at}</time></div>
<Link className="button secondary" to={n.type==='message'?`/offers/${n.offer_id}/chat`:'/offers'}>Open</Link></li>)}</ul>:<p>No notifications.</p>}</section>;
}
