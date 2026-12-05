import {useEffect,useState} from 'react';
import {api} from '../api.js';
import {GOVERNORATES,CONDITIONS} from '../lib/options.js';
export default function ListingForm({title,initial,submitLabel,onSubmit,error,children}){
const [form,setForm]=useState(initial),[cats,setCats]=useState([]);
useEffect(()=>{api('/categories').then(c=>{setCats(c);setForm(f=>f.category_id?f:{...f,category_id:c[0]?.id||''})})},[]);
const bind=k=>({value:form[k],onChange:e=>setForm(f=>({...f,[k]:e.target.value}))});
const submit=e=>{
e.preventDefault();
if(!form.title.trim()||!form.description.trim())return;
onSubmit({...form,price:Number(form.price),category_id:Number(form.category_id),trade_value:Number(form.trade_value||0)});
};
return <form className="panel listing-form" onSubmit={submit}><div className="form-heading"><span>Listing details</span><h1>{title}</h1></div>
<label>Title<input {...bind('title')} required/></label>
<label>Description<textarea {...bind('description')} required/></label>
<label>Category<select {...bind('category_id')}>{cats.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
<label>Condition<select {...bind('condition')}>{CONDITIONS.map(c=><option key={c}>{c}</option>)}</select></label>
<label>Governorate<select {...bind('governorate')} required><option value="">Choose a governorate</option>{GOVERNORATES.map(g=><option key={g}>{g}</option>)}</select></label>
<label>Mode<select {...bind('mode')}><option value="sell">Sell</option><option value="swap">Equal swap</option></select></label>
<label>Price<input type="number" min="1" {...bind('price')} required/></label>
<label>Currency<select {...bind('currency')}><option>EGP</option><option>USD</option></select></label>
{form.mode==='swap'?<><label>What are you looking for?<textarea {...bind('trade_details')} placeholder="Example: PS5 console or equivalent value in games"/></label><label>Optional additional payment<input type="number" min="0" {...bind('trade_value')} placeholder="0"/></label></>:null}
{children}{error?<p role="alert">{error}</p>:null}<div className="form-actions"><button type="submit">{submitLabel}</button></div></form>;
}
