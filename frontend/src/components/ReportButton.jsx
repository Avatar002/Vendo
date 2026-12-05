import {useState} from 'react';
import {api} from '../api.js';
import {useAuth} from '../hooks/useAuth.jsx';
export default function ReportButton({targetType,targetId}){
const {token}=useAuth();
const [open,setOpen]=useState(false),[reason,setReason]=useState(''),[error,setError]=useState(''),[sent,setSent]=useState(false);
const submit=async e=>{
e.preventDefault();
setError('');
try{await api('/reports',{method:'POST',token,body:{target_type:targetType,target_id:targetId,reason}});setSent(true)}
catch(err){setError(err.message)}
};
if(sent)return <p role="status">Report submitted. A moderator will review it.</p>;
if(!open)return <button className="secondary" onClick={()=>setOpen(true)}>Report this {targetType}</button>;
return <form className="inline-form" onSubmit={submit}><label>Reason for report<textarea value={reason} minLength="5" maxLength="500" onChange={e=>setReason(e.target.value)} required/></label>
{error?<p role="alert">{error}</p>:null}<button type="submit">Submit report</button><button type="button" className="secondary" onClick={()=>setOpen(false)}>Cancel</button></form>;
}
