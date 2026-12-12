const apiOrigin=(import.meta.env.VITE_API_URL||'').replace(/\/+$/,'');

export const apiEndpoint=path=>`${apiOrigin}/api/v1${path}`;

export function websocketEndpoint(token){
const backend=new URL(apiOrigin||location.origin,location.origin);
const protocol=backend.protocol==='https:'?'wss:':'ws:';
return `${protocol}//${backend.host}/ws?token=${encodeURIComponent(token)}`;
}

export function assetUrl(url){
if(typeof url!=='string'||!url)return url;
if(url.startsWith('/assets/'))return `${import.meta.env.BASE_URL}${url.slice(1)}`;
if(url.startsWith('/uploads/')&&apiOrigin)return `${apiOrigin}${url}`;
return url;
}

export async function api(path,{method='GET',body,form,token}={}){
const headers={...(token&&{Authorization:`Bearer ${token}`}),...(body&&{'Content-Type':'application/json'})};
const res=await fetch(apiEndpoint(path),{method,headers,body:form||(body&&JSON.stringify(body))});
const data=res.status===204?null:await res.json();
if(!res.ok){
const error=new Error(data?.error||`Request failed (${res.status})`);
error.status=res.status;
throw error;
}
return data;
}
