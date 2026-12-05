import {useState} from 'react';
export function useForm(initial,rules){
const [values,setValues]=useState(initial);
const [touched,setTouched]=useState({});
const errors=Object.fromEntries(Object.entries(rules).map(([k,rule])=>[k,rule(values[k],values)]).filter(([,message])=>message));
const touch=name=>setTouched(t=>({...t,[name]:true}));
const shown=name=>touched[name]&&errors[name];
const bind=name=>({name,value:values[name],onChange:e=>{setValues(v=>({...v,[name]:e.target.value}));touch(name)},onBlur:()=>touch(name),'aria-invalid':!!shown(name),'aria-describedby':shown(name)?`${name}-error`:undefined});
const touchAll=()=>setTouched(Object.fromEntries(Object.keys(rules).map(k=>[k,true])));
return {values,setValues,errors,touched,bind,touchAll,valid:!Object.keys(errors).length};
}
