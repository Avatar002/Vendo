import {useCallback,useEffect,useState} from 'react';
import {api} from '../api.js';
import {useAuth} from '../hooks/useAuth.jsx';
import Pager from './Pager.jsx';
export default function PagedTable({caption,path,params={},columns,refreshKey=0}){
const {token}=useAuth();
const [page,setPage]=useState(1),[data,setData]=useState({items:[],pages:1}),[error,setError]=useState('');
const key=JSON.stringify(params);
useEffect(()=>{setPage(1)},[key]);
const load=useCallback(()=>api(`${path}?${new URLSearchParams({...JSON.parse(key),page,limit:10})}`,{token}).then(d=>{setData(d);setError('')}).catch(e=>setError(e.message)),[path,key,page,token]);
useEffect(()=>{load()},[load,refreshKey]);
return <div><div className="table-wrap" tabIndex="0" role="region" aria-label={caption}><table><caption>{caption}</caption>
<thead><tr>{columns.map(c=><th key={c.label} scope="col">{c.label}</th>)}</tr></thead>
<tbody>{data.items.map(row=><tr key={row.id}>{columns.map(c=><td key={c.label}>{c.render?c.render(row,load):row[c.key]}</td>)}</tr>)}</tbody></table></div>
{error?<p role="alert">{error}</p>:null}{!data.items.length&&!error?<p>No records.</p>:null}
<Pager page={page} pages={data.pages} onChange={setPage}/></div>;
}
