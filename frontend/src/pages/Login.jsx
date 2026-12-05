import {useState} from 'react';
import {Link,useNavigate} from 'react-router-dom';
import {useAuth} from '../hooks/useAuth.jsx';
import {useForm} from '../hooks/useForm.js';
import {rules} from '../lib/validation.js';
import {homeFor} from '../lib/roles.js';
import Field from '../components/Field.jsx';
export default function Login(){
const {login}=useAuth(),nav=useNavigate();
const form=useForm({email:'',password:''},{email:rules.email,password:rules.required});
const [error,setError]=useState('');
const submit=async e=>{
e.preventDefault();
setError('');
form.touchAll();
if(!form.valid)return;
try{
const user=await login(form.values.email,form.values.password);
nav(homeFor(user.role));
}catch(err){setError(err.message)}
};
return <form className="panel" onSubmit={submit} noValidate><h1>Sign in</h1>
<Field label="Email" name="email" type="email" autoComplete="email" form={form}/>
<Field label="Password" name="password" type="password" autoComplete="current-password" form={form}/>
{error?<p role="alert">{error}</p>:null}<button type="submit">Sign in</button>
<p>New to Vendo? <Link to="/register">Create an account</Link></p></form>;
}
