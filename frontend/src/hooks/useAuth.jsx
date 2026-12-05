import {createContext,useContext,useState} from 'react';
import {api} from '../api.js';
const Ctx=createContext(null);
export function AuthProvider({children}){
const [session,setSession]=useState(()=>JSON.parse(localStorage.getItem('vendo')||'null'));
const store=s=>{setSession(s);s?localStorage.setItem('vendo',JSON.stringify(s)):localStorage.removeItem('vendo')};
const authenticate=async(path,body)=>{
const next=await api(path,{method:'POST',body});
store(next);
return next.user;
};
const login=(email,password)=>authenticate('/auth/login',{email,password});
const register=values=>authenticate('/auth/register',values);
const updateUser=user=>store({...session,user});
const logout=()=>store(null);
return <Ctx.Provider value={{user:session?.user,token:session?.token,login,register,updateUser,logout}}>{children}</Ctx.Provider>;
}
export const useAuth=()=>useContext(Ctx);
