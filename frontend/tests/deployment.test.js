import {apiEndpoint,assetUrl,websocketEndpoint} from '../src/api.js';
import {validateCloudflareEnvironment} from '../scripts/validate-cloudflare-env.js';
import {readFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

test('local API requests continue to use the Vite development proxy',()=>{
expect(apiEndpoint('/listings')).toBe('/api/v1/listings');
});

test('local product and uploaded images keep their proxied paths',()=>{
expect(assetUrl('/assets/products/camera-kit.jpg')).toBe(`${import.meta.env.BASE_URL}assets/products/camera-kit.jpg`);
expect(assetUrl('/uploads/photo.jpg')).toBe('/uploads/photo.jpg');
});

test('WebSocket connections use the current origin and encode the token',()=>{
const backend=new URL(location.origin);
const protocol=backend.protocol==='https:'?'wss:':'ws:';
expect(websocketEndpoint('jwt with spaces')).toBe(`${protocol}//${backend.host}/ws?token=jwt%20with%20spaces`);
});

test('Cloudflare production builds require an HTTPS API origin',()=>{
expect(()=>validateCloudflareEnvironment({}, {required:true})).toThrow(/VITE_API_URL/);
expect(()=>validateCloudflareEnvironment({VITE_API_URL:'http://api.example.test'}, {required:true})).toThrow(/HTTPS origin/);
expect(()=>validateCloudflareEnvironment({VITE_API_URL:'https://api.example.test/api'}, {required:true})).toThrow(/HTTPS origin/);
});

test('Cloudflare production builds accept an HTTPS API origin at the domain root',()=>{
expect(()=>validateCloudflareEnvironment({VITE_API_URL:'https://api.example.test',VITE_BASE_PATH:'/'}, {required:true})).not.toThrow();
});

test('Workers static assets are configured to serve the built SPA from the root',async()=>{
const directory=dirname(fileURLToPath(import.meta.url));
const config=JSON.parse(await readFile(resolve(directory,'../wrangler.jsonc'),'utf8'));
expect(config.name).toBe('vendo');
expect(config.main).toBeUndefined();
expect(config.assets).toEqual({
directory:'./dist',
not_found_handling:'single-page-application'
});
});
