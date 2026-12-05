import {useEffect,useState} from 'react';
import {api} from '../api.js';
import {useAuth} from '../hooks/useAuth.jsx';
import {useForm} from '../hooks/useForm.js';
import {rules,normalizePhone} from '../lib/validation.js';
import {GOVERNORATES} from '../lib/options.js';
import Field from '../components/Field.jsx';
const empty={name:'',phone:'',governorate:'',city_area:'',bio:'',show_phone:false};
export default function MyProfile(){
const {token,updateUser}=useAuth();
const form=useForm(empty,{name:rules.name,phone:rules.optionalPhone,governorate:rules.governorate,city_area:rules.city_area,bio:rules.bio});
const {setValues}=form;
const [loaded,setLoaded]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState(false);
useEffect(()=>{
api('/users/me',{token}).then(u=>{
setValues({name:u.name,phone:u.phone||'',governorate:u.governorate||'',city_area:u.city_area||'',bio:u.bio||'',show_phone:u.show_phone});
setLoaded(true);
}).catch(e=>setError(e.message));
},[token,setValues]);
const canShare=!!normalizePhone(form.values.phone);
const submit=async e=>{
e.preventDefault();
setError('');
setSaved(false);
form.touchAll();
if(!form.valid)return;
const {name,phone,governorate,city_area,bio,show_phone}=form.values;
try{
const user=await api('/users/me',{method:'PATCH',token,body:{name,phone:phone.trim(),governorate,city_area,bio,show_phone:canShare&&show_phone}});
updateUser(user);
setSaved(true);
}catch(err){setError(err.message)}
};
if(!loaded)return error?<p role="alert">{error}</p>:<p aria-live="polite">Loading…</p>;
return <form className="panel" onSubmit={submit} noValidate><h1>My profile</h1>
<Field label="Full name" name="name" autoComplete="name" form={form}/>
<Field label="Phone number" name="phone" type="tel" autoComplete="tel" form={form}/>
<label className="inline"><input type="checkbox" checked={canShare&&form.values.show_phone} disabled={!canShare} onChange={e=>setValues(v=>({...v,show_phone:e.target.checked}))}/>Show my phone number on my public profile</label>
<p className="meta">Your number is always shared with the other person once an offer between you is accepted.</p>
<Field label="Governorate" name="governorate" as="select" form={form}><option value="">Choose a governorate</option>{GOVERNORATES.map(g=><option key={g}>{g}</option>)}</Field>
<Field label="Address or neighborhood" name="city_area" form={form}/>
<Field label="Bio" name="bio" as="textarea" form={form}/>
{error?<p role="alert">{error}</p>:null}{saved?<p>Profile saved.</p>:null}
<button type="submit">Save changes</button></form>;
}
