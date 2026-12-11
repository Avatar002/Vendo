import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {mkdtempSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
const dir=mkdtempSync(join(tmpdir(),'vendo-static-'));
writeFileSync(join(dir,'index.html'),'<div id="root">vendo-shell</div>');
process.env.STATIC_DIR=dir;
process.env.FORCE_HTTPS='true';
const {db}=await import('../src/db/index.js');
const {default:app}=await import('../src/app.js');
const server=http.createServer(app);
await new Promise(resolve=>server.listen(0,resolve));
const base=`http://127.0.0.1:${server.address().port}`;
const secure={'X-Forwarded-Proto':'https'};
const get=(path,headers={})=>fetch(base+path,{redirect:'manual',headers});
after(()=>{server.closeAllConnections();server.close()});
test('default categories are available without demo seeding',()=>{
assert.deepEqual(db.prepare('SELECT name FROM categories ORDER BY id').all().map(row=>row.name),['Electronics','Vehicles','Furniture','Fashion','Property']);
assert.equal(db.prepare('SELECT COUNT(*) c FROM users').get().c,0);
});
test('plain http requests are redirected to https',async()=>{
const r=await get('/api/v1/categories');
assert.equal(r.status,301);
assert.match(r.headers.get('location'),/^https:\/\/127\.0\.0\.1:\d+\/api\/v1\/categories$/);
});
test('the health check is reachable without https for platform probes',async()=>{assert.equal((await get('/api/health')).status,200)});
test('requests forwarded as https by the proxy are served',async()=>{
const r=await get('/api/v1/categories',secure);
assert.equal(r.status,200);
assert.match(r.headers.get('content-security-policy'),/upgrade-insecure-requests/);
});
test('the built frontend is served with client-side route fallback',async()=>{
const r=await get('/offers/5/chat',secure);
assert.equal(r.status,200);
assert.match(await r.text(),/vendo-shell/);
});
test('unknown api routes still return json 404 when the frontend is served',async()=>{
const r=await get('/api/v1/nothing',secure);
assert.equal(r.status,404);
assert.equal((await r.json()).error,'Not found');
});
test('production refuses to start without a JWT secret',()=>{
const r=spawnSync(process.execPath,['--input-type=module','-e',"await import('./src/config.js')"],{cwd:fileURLToPath(new URL('..',import.meta.url)),env:{PATH:process.env.PATH,NODE_ENV:'production'},encoding:'utf8'});
assert.notEqual(r.status,0);
assert.match(r.stderr,/JWT_SECRET/);
});
