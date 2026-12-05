import {createContext,useContext,useEffect,useState,useCallback} from 'react';
import {api} from '../api.js';
import {useAuth} from './useAuth.jsx';
const Ctx=createContext(null);
export function FavoritesProvider({children}){
const {token}=useAuth();
const [ids,setIds]=useState(new Set());
useEffect(()=>{
if(!token){setIds(new Set());return}
api('/favorites',{token}).then(list=>setIds(new Set(list.map(l=>l.id))));
},[token]);
const toggle=useCallback(async id=>{
const has=ids.has(id);
await api(`/favorites/${id}`,{method:has?'DELETE':'PUT',token});
setIds(prev=>{const next=new Set(prev);has?next.delete(id):next.add(id);return next});
},[ids,token]);
return <Ctx.Provider value={{ids,toggle}}>{children}</Ctx.Provider>;
}
export const useFavorites=()=>useContext(Ctx);
