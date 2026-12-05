import React from 'react';
import {createRoot} from 'react-dom/client';
import {BrowserRouter} from 'react-router-dom';
import App from './App.jsx';
import {AuthProvider} from './hooks/useAuth.jsx';
import {FavoritesProvider} from './hooks/useFavorites.jsx';
import {RealtimeProvider} from './hooks/useRealtime.jsx';
import './styles/base.css';
import './styles/layout.css';
import './styles/listings.css';
import './styles/offers.css';
import './styles/chat.css';
import './styles/admin.css';
import './styles/dashboard.css';
const pagesRedirect=sessionStorage.getItem('vendo-pages-redirect');
if(pagesRedirect){
sessionStorage.removeItem('vendo-pages-redirect');
const target=new URL(pagesRedirect,location.origin);
if(target.origin===location.origin&&target.pathname.startsWith(import.meta.env.BASE_URL)){
history.replaceState(null,'',`${target.pathname}${target.search}${target.hash}`);
}
}
createRoot(document.getElementById('root')).render(
<BrowserRouter basename={import.meta.env.BASE_URL} future={{v7_startTransition:true,v7_relativeSplatPath:true}}>
<AuthProvider><FavoritesProvider><RealtimeProvider><App/></RealtimeProvider></FavoritesProvider></AuthProvider>
</BrowserRouter>
);
