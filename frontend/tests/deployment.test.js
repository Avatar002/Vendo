import {apiEndpoint,assetUrl,websocketEndpoint} from '../src/api.js';
import {validateCloudflareEnvironment} from '../scripts/validate-cloudflare-env.js';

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

test('Cloudflare Pages builds require an HTTPS API origin',()=>{
expect(()=>validateCloudflareEnvironment({CF_PAGES:'1'})).toThrow(/VITE_API_URL/);
expect(()=>validateCloudflareEnvironment({CF_PAGES:'1',VITE_API_URL:'http://api.example.test'})).toThrow(/HTTPS origin/);
expect(()=>validateCloudflareEnvironment({CF_PAGES:'1',VITE_API_URL:'https://api.example.test/api'})).toThrow(/HTTPS origin/);
});

test('Cloudflare Pages accepts an HTTPS API origin at the domain root',()=>{
expect(()=>validateCloudflareEnvironment({CF_PAGES:'1',VITE_API_URL:'https://api.example.test',VITE_BASE_PATH:'/'})).not.toThrow();
});
