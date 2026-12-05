import {useAuth} from '../hooks/useAuth.jsx';
import {useFavorites} from '../hooks/useFavorites.jsx';
export default function FavoriteButton({listing}){
const {user}=useAuth();
const {ids,toggle}=useFavorites();
if(!user)return null;
const on=ids.has(listing.id);
return <button className="secondary" aria-pressed={on} onClick={()=>toggle(listing.id)}>{on?'Saved':'Save'}<span className="sr-only"> {listing.title}</span></button>;
}
