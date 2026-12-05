import {useState} from 'react';
import {Link,useNavigate} from 'react-router-dom';
import {useAuth} from '../hooks/useAuth.jsx';
import {useForm} from '../hooks/useForm.js';
import {rules} from '../lib/validation.js';
import {homeFor} from '../lib/roles.js';
import {GOVERNORATES} from '../lib/options.js';
import Field from '../components/Field.jsx';
export default function Register(){
const {register}=useAuth(),nav=useNavigate();
const form=useForm({name:'',email:'',password:'',phone:'',governorate:'',city_area:''},{name:rules.name,email:rules.email,password:rules.password,phone:rules.phone,governorate:rules.governorate,city_area:rules.city_area});
const [error,setError]=useState('');
const submit=async e=>{
e.preventDefault();
setError('');
form.touchAll();
if(!form.valid)return;
try{
const user=await register(form.values);
nav(homeFor(user.role));
}catch(err){setError(err.message)}
};
return <form className="panel" onSubmit={submit} noValidate><h1>Create your account</h1>
<Field label="Full name" name="name" autoComplete="name" form={form}/>
<Field label="Email" name="email" type="email" autoComplete="email" form={form}/>
<Field label="Password" name="password" type="password" autoComplete="new-password" form={form}/>
<Field label="Phone number" name="phone" type="tel" autoComplete="tel" form={form}/>
<Field label="Governorate" name="governorate" as="select" form={form}><option value="">Choose a governorate</option>{GOVERNORATES.map(g=><option key={g}>{g}</option>)}</Field>
<Field label="Address or neighborhood" name="city_area" autoComplete="address-level2" form={form}/>
{error?<p role="alert">{error}</p>:null}<button type="submit">Create account</button>
<p>Already registered? <Link to="/login">Sign in</Link></p></form>;
}
