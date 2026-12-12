export function validateCloudflareEnvironment(env=process.env,{required=env.CF_PAGES==='1'}={}){
if(!required)return;
const value=env.VITE_API_URL;
if(!value)throw new Error('Set VITE_API_URL in the Cloudflare build environment to the HTTPS origin of a deployed API.');
let url;
try{url=new URL(value)}catch{throw new Error('VITE_API_URL must be a valid HTTPS origin.')}
if(url.protocol!=='https:'||url.pathname!=='/'||url.search||url.hash||url.username||url.password)throw new Error('VITE_API_URL must be an HTTPS origin without a path, query, credentials, or fragment.');
if(env.VITE_BASE_PATH&&env.VITE_BASE_PATH!=='/')throw new Error('Cloudflare Workers serves this site from the domain root; set VITE_BASE_PATH to /.');
}

validateCloudflareEnvironment(process.env,{required:process.argv.includes('--required')});
