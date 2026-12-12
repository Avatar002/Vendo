import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
const [repositoryOwner,repositoryName]=process.env.GITHUB_REPOSITORY?.split('/')||[];
const isUserSite=repositoryName?.toLowerCase()===`${repositoryOwner?.toLowerCase()}.github.io`;
const defaultBase=process.env.GITHUB_ACTIONS==='true'&&repositoryName&&!isUserSite?`/${repositoryName}/`:'/';
const configuredBase=process.env.VITE_BASE_PATH||defaultBase;
const base=configuredBase.endsWith('/')?configuredBase:`${configuredBase}/`;
if(!base.startsWith('/'))throw new Error('VITE_BASE_PATH must be an absolute path beginning with /.');

function pagesFallback(){
let basePath='/';
return {
name:'github-pages-spa-fallback',
apply:'build',
configResolved(config){basePath=config.base},
generateBundle(){
if(process.env.CF_PAGES==='1')return;
const redirect=`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Vendo</title></head><body><script>sessionStorage.setItem('vendo-pages-redirect',location.pathname+location.search+location.hash);location.replace(${JSON.stringify(basePath)});</script></body></html>`;
this.emitFile({type:'asset',fileName:'404.html',source:redirect});
}
};
}

export default defineConfig({
base,
plugins:[react(),pagesFallback()],
server:{proxy:{'/api':'http://localhost:5000','/uploads':'http://localhost:5000','/ws':{target:'ws://localhost:5000',ws:true}}},
test:{environment:'jsdom',globals:true,setupFiles:'./tests/setup.js',css:false}
});
