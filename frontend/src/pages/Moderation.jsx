import {useState} from 'react';
import {api} from '../api.js';
import {useAuth} from '../hooks/useAuth.jsx';
import PagedTable from '../components/PagedTable.jsx';
export default function Moderation(){
const {token}=useAuth();
const [status,setStatus]=useState('open'),[error,setError]=useState('');
const act=async(path,body,reload)=>{
setError('');
try{await api(path,{method:'PATCH',token,body});reload()}
catch(e){setError(e.message)}
};
const columns=[
{label:'Report',render:r=>`#${r.id} by ${r.reporter_name}`},
{label:'Target',render:r=>r.listing_id?`Listing #${r.listing_id}: ${r.listing_title} (${r.listing_status})`:`User #${r.user_id}: ${r.user_name}`},
{label:'Reason',key:'reason'},
{label:'Status',render:r=><span className={`badge ${r.status}`}>{r.status}</span>},
{label:'Actions',render:(r,reload)=><div className="actions">
{r.listing_status==='active'?<button onClick={()=>act(`/moderation/listings/${r.listing_id}`,{status:'hidden'},reload)}>Hide</button>:null}
{r.listing_status==='hidden'?<button onClick={()=>act(`/moderation/listings/${r.listing_id}`,{status:'active'},reload)}>Unhide</button>:null}
{r.listing_status==='active'||r.listing_status==='hidden'?<button className="secondary" onClick={()=>act(`/moderation/listings/${r.listing_id}`,{status:'removed'},reload)}>Remove</button>:null}
{r.status==='open'?<><button onClick={()=>act(`/moderation/reports/${r.id}`,{status:'actioned'},reload)}>Mark actioned</button><button className="secondary" onClick={()=>act(`/moderation/reports/${r.id}`,{status:'dismissed'},reload)}>Dismiss</button></>:null}</div>}
];
return <section><h1>Moderation queue</h1>
<label>Show reports<select value={status} onChange={e=>setStatus(e.target.value)}><option value="open">Open</option><option value="actioned">Actioned</option><option value="dismissed">Dismissed</option><option value="">All</option></select></label>
{error?<p role="alert">{error}</p>:null}
<PagedTable caption="Reports" path="/moderation/reports" params={{status}} columns={columns}/></section>;
}
