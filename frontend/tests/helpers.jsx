import {render} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {vi} from 'vitest';
import App from '../src/App.jsx';
import {AuthProvider} from '../src/hooks/useAuth.jsx';
import {FavoritesProvider} from '../src/hooks/useFavorites.jsx';
import {RealtimeProvider} from '../src/hooks/useRealtime.jsx';
export const session=(role='user')=>({token:'token',user:{id:{user:3,staff:2,admin:1}[role],name:role,email:`${role}@vendo.test`,role}});
export const listingItem={id:1,seller_id:7,category_id:1,title:'iPhone 13',description:'Clean',condition:'used',governorate:'Giza',mode:'sell',price:18000,currency:'EGP',price_egp:18000,featured:1,status:'active',images:[],seller_name:'Seller',seller_trust:{badge:'Trusted',average:4.8,count:6,score:90}};
export const profile={id:3,name:'user',email:'user@vendo.test',role:'user',phone:'+201234567890',governorate:'Giza',city_area:'Dokki',bio:'Hello',show_phone:false};
export const page=(items,pages=1)=>({items,pages,total:items.length,page:1,limit:12});
export const failure=(status,error)=>({__status:status,error});
const defaults={'GET /favorites':[],'GET /notifications':[],'GET /categories':[{id:1,name:'Electronics'},{id:3,name:'Furniture'}],'GET /listings':page([])};
const respond=(status,payload)=>({ok:status<400,status,json:async()=>payload});
export function mockFetch(routes){
const table={...defaults,...routes};
const fn=vi.fn(async(url,opts={})=>{
const [path,query='']=url.replace('/api/v1','').split('?');
const key=`${opts.method||'GET'} ${path}`;
if(!(key in table))return respond(404,{error:`Unmocked ${key}`});
const entry=table[key];
const value=typeof entry==='function'?entry(opts.body?JSON.parse(opts.body):null,new URLSearchParams(query)):entry;
if(value===null)return respond(204,null);
if(value?.__status)return respond(value.__status,{error:value.error});
return respond(200,value);
});
vi.stubGlobal('fetch',fn);
return fn;
}
export function renderApp(path,{as,routes={}}={}){
if(as)localStorage.setItem('vendo',JSON.stringify(session(as)));
const fetch=mockFetch(routes);
render(<MemoryRouter initialEntries={[path]}><AuthProvider><FavoritesProvider><RealtimeProvider><App/></RealtimeProvider></FavoritesProvider></AuthProvider></MemoryRouter>);
return {fetch};
}
export const calls=(fetch,method,path)=>fetch.mock.calls.filter(([url,opts])=>(opts?.method||'GET')===method&&url.replace('/api/v1','').split('?')[0]===path);
export const bodyOf=call=>JSON.parse(call[1].body);
