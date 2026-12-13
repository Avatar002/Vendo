import {Routes,Route,useLocation} from 'react-router-dom';
import Header from './components/Header.jsx';
import DemoNotice from './components/DemoNotice.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import Listings from './pages/Listings.jsx';
import ListingDetail from './pages/ListingDetail.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import MyProfile from './pages/MyProfile.jsx';
import NewListing from './pages/NewListing.jsx';
import EditListing from './pages/EditListing.jsx';
import MyListings from './pages/MyListings.jsx';
import Offers from './pages/Offers.jsx';
import Chat from './pages/Chat.jsx';
import Favorites from './pages/Favorites.jsx';
import Notifications from './pages/Notifications.jsx';
import Profile from './pages/Profile.jsx';
import Moderation from './pages/Moderation.jsx';
import Admin from './pages/Admin.jsx';
const guard=(el,roles)=><ProtectedRoute roles={roles}>{el}</ProtectedRoute>;
export default function App(){
const location=useLocation();
return <><a className="skip" href="#main">Skip to content</a><Header/><main id="main"><DemoNotice/><div className="page-transition" key={location.pathname}><Routes>
<Route path="/" element={<Listings/>}/>
<Route path="/listings/:id" element={<ListingDetail/>}/>
<Route path="/users/:id" element={<Profile/>}/>
<Route path="/login" element={<Login/>}/>
<Route path="/register" element={<Register/>}/>
<Route path="/profile" element={guard(<MyProfile/>)}/>
<Route path="/sell" element={guard(<NewListing/>)}/>
<Route path="/listings/:id/edit" element={guard(<EditListing/>)}/>
<Route path="/my-listings" element={guard(<MyListings/>)}/>
<Route path="/dashboard" element={guard(<MyListings/>)}/>
<Route path="/offers" element={guard(<Offers/>)}/>
<Route path="/offers/:id/chat" element={guard(<Chat/>)}/>
<Route path="/favorites" element={guard(<Favorites/>)}/>
<Route path="/notifications" element={guard(<Notifications/>)}/>
<Route path="/moderation" element={guard(<Moderation/>,['staff','admin'])}/>
<Route path="/admin" element={guard(<Admin/>,['admin'])}/>
<Route path="*" element={<Listings/>}/>
</Routes></div></main></>;
}
