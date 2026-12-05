import {Link} from 'react-router-dom';
import {useAuth} from '../hooks/useAuth.jsx';
import {useRealtime} from '../hooks/useRealtime.jsx';
export default function Header(){
const {user,logout}=useAuth();
const {unread}=useRealtime();
return <header className="site-header">
<div className="header-main">
<Link to="/" className="brand" aria-label="Vendo marketplace">VENDO<span>.</span></Link>
<Link to="/" className="header-search-mobile">Search marketplace</Link>
<nav aria-label="Primary">
{user?<><Link to="/dashboard">Dashboard</Link><Link to="/favorites">Saved</Link><Link to="/offers">Offers</Link><Link to="/notifications" className="notification-link" aria-label={unread?`Notifications (${unread} unread)`:'Notifications'}>Notifications{unread?<span>{unread}</span>:null}</Link><Link to="/profile">Account</Link>
{user.role!=='user'?<Link to="/moderation">Moderation</Link>:null}{user.role==='admin'?<Link to="/admin">Admin</Link>:null}
<button className="header-signout" onClick={logout}>Sign out</button></>:<><Link to="/register" className="secondary">Create account</Link><Link to="/login" className="primary">Sign in</Link></>}
</nav>
</div>
</header>;
}
