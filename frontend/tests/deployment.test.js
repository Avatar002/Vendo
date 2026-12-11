import {apiEndpoint,assetUrl,websocketEndpoint} from '../src/api.js';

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
