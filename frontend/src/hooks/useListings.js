import {useEffect,useState} from 'react';
import {api} from '../api.js';
export function useListings(filters){
const [state,setState]=useState({items:[],pages:1,loading:true,error:null});
const key=new URLSearchParams(filters).toString();
useEffect(()=>{
let live=true;
setState(s=>({...s,loading:true,error:null}));
api(`/listings?${key}`).then(d=>live&&setState({...d,loading:false,error:null})).catch(e=>live&&setState(s=>({...s,loading:false,error:e.message})));
return()=>{live=false};
},[key]);
return state;
}
