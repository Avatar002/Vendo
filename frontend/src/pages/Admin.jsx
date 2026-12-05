import {useEffect,useState} from 'react';
import {api} from '../api.js';
import {useAuth} from '../hooks/useAuth.jsx';
import BarChart from '../components/BarChart.jsx';
import PagedTable from '../components/PagedTable.jsx';
const LABELS={users:'Users',activeListings:'Active listings',soldListings:'Sold listings',offers:'Offers',acceptedOffers:'Accepted offers',openReports:'Open reports',averageRating:'Average rating'};
export default function Admin(){
const {user,token}=useAuth();
const [stats,setStats]=useState(null),[error,setError]=useState(''),[version,setVersion]=useState(0),[search,setSearch]=useState('');
useEffect(()=>{api('/admin/stats',{token}).then(setStats).catch(e=>setError(e.message))},[token]);
const changeRole=async(u,role,reload)=>{
setError('');
try{await api(`/admin/users/${u.id}/role`,{method:'PATCH',token,body:{role}});reload();setVersion(v=>v+1)}
catch(e){setError(e.message)}
};
const userColumns=[
{label:'Name',key:'name'},{label:'Email',key:'email'},{label:'Listings',key:'listings'},
{label:'Role',render:(u,reload)=><select aria-label={`Role for ${u.name}`} value={u.role} disabled={u.id===user.id} onChange={e=>changeRole(u,e.target.value,reload)}><option>user</option><option>staff</option><option>admin</option></select>}
];
const auditColumns=[
{label:'When',key:'created_at'},{label:'Actor',key:'actor_name'},{label:'Action',key:'action'},
{label:'Entity',render:a=>`${a.entity_type} #${a.entity_id}`},{label:'Details',render:a=>a.details||''}
];
return <section><h1>Admin dashboard</h1>{error?<p role="alert">{error}</p>:null}
{stats?<><dl className="metrics">{Object.entries(stats.metrics).map(([k,v])=><div key={k} className="metric"><dt>{LABELS[k]}</dt><dd>{v??'–'}</dd></div>)}</dl>
<div className="charts"><BarChart title="Listings by category" data={stats.charts.listingsByCategory}/><BarChart title="Offers by status" data={stats.charts.offersByStatus}/><BarChart title="Listings created, last 14 days" data={stats.charts.listingsPerDay} format={l=>l.slice(5)}/></div></>:<p aria-live="polite">Loading…</p>}
<h2>Users</h2><label>Search users<input value={search} onChange={e=>setSearch(e.target.value)}/></label>
<PagedTable caption="Users" path="/admin/users" params={search?{q:search}:{}} columns={userColumns}/>
<h2>Audit log</h2><PagedTable caption="Audit log" path="/admin/audit-logs" columns={auditColumns} refreshKey={version}/></section>;
}
