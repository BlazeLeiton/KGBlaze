import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import worker from '../src/worker.mjs';
import {PORTAL_HOST,routePortalRequest} from '../src/portal-route.mjs';

const base='https://kgblaze.dpdns.org';
function setup(){
 const assetPaths=[];
 const env={
  DB:{prepare(){return {first:async()=>null};}},
  ASSETS:{fetch:async req=>{
   assetPaths.push(new URL(req.url).pathname);
   return new Response('VIEWER',{headers:{'Content-Type':'text/html'}});
  }}
 };
 return {env,assetPaths};
}
test('portal host is exact and old Worker URLs remain untouched',()=>{
 assert.equal(PORTAL_HOST,'kgblaze.dpdns.org');
 const old=new Request('https://kgblaze-terminal.drago68575.workers.dev/api/public');
 assert.equal(routePortalRequest(old).request,old);
 assert.equal(routePortalRequest(old).isPortal,false);
});
test('portal root serves KGBlaze home, while /departures retains the permanent board alias',async()=>{
 const {env,assetPaths}=setup();
 const home=await worker.fetch(new Request(base+'/?flight=sample'),env);
 assert.equal(home.status,200);
 assert.equal(home.headers.get('Content-Type'),'text/html; charset=utf-8');
 assert.equal(await home.text(),'VIEWER');
 const homeAlias=await worker.fetch(new Request(base+'/index.html'),env);
 assert.equal(homeAlias.status,200);
 assert.deepEqual(assetPaths,['/home.html','/home.html']);
 const alias=await worker.fetch(new Request(base+'/departures?embed=1'),env);
 assert.equal(alias.status,308);
 assert.equal(alias.headers.get('location'),base+'/departures/?embed=1');
});
test('new /departures and old workers.dev root both serve the existing viewer',async()=>{
 const {env,assetPaths}=setup();
 const page=await worker.fetch(new Request(base+'/departures/'),env);
 assert.equal(page.status,200);
 assert.equal(await page.text(),'VIEWER');
 const old=await worker.fetch(new Request('https://kgblaze-terminal.drago68575.workers.dev/'),env);
 assert.equal(old.status,200);
 assert.equal(await old.text(),'VIEWER');
 assert.deepEqual(assetPaths,['/','/']);
});
test('scoped public endpoints and temporary root API alias share the same state',async()=>{
 const {env}=setup();
 for(const path of ['/departures/api/public','/api/public']){
  const res=await worker.fetch(new Request(base+path),env);
  assert.equal(res.status,200,path);
  const payload=await res.json();
  assert.equal(payload.revision,0);
  assert.deepEqual(payload.events,[]);
 }
 for(const path of ['/departures/api/health','/api/health']){
  const res=await worker.fetch(new Request(base+path),env);
  assert.equal(res.status,200);
  assert.equal((await res.json()).service,'kgblaze-terminal');
 }
});
test('admin APIs, wrong paths and write methods are blocked on the vanity host',async()=>{
 const {env}=setup();
 for(const [path,expected] of [
 ['/api/admin/snapshot',404],['/departures/api/admin/snapshot',401],
 ['/departures/api/admin/publish',405],['/departures/api/youtube-preflight',404],
 ['/not-a-service',404]]){
  const res=await worker.fetch(new Request(base+path),env);
  assert.equal(res.status,expected,path);
 }
 const write=await worker.fetch(new Request(base+'/departures/api/public',{method:'POST'}),env);
 assert.equal(write.status,405);
});
test('embedded viewer retains historical /api/public request through read-only alias',async()=>{
 const {env,assetPaths}=setup();
 const x=await worker.fetch(new Request(base+'/departures/index.html?embed=1'),env);
 assert.equal(x.status,200);
 assert.deepEqual(assetPaths,['/index.html']);
 const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
 assert.ok(html.includes("fetch('/api/public',{cache:'no-cache'})"));
});

test('Get Games art route allowed read-only under /departures; never opens admin paths',async()=>{
 const {env}=setup();
 const allowed=await worker.fetch(new Request(base+'/departures/api/public/twitch-box-art?name=Azur%20Lane'),env);
 assert.equal(allowed.status,404);
 assert.equal((await allowed.json()).error,'CATEGORY_NOT_PUBLISHED');
 const blocked=await worker.fetch(new Request(base+'/api/public/twitch-box-art?name=Azur%20Lane'),env);
 assert.equal(blocked.status,404);
 assert.equal((await blocked.json()).error,'NOT_FOUND');
 const write=await worker.fetch(new Request(base+'/departures/api/public/twitch-box-art',{method:'POST'}),env);
 assert.equal(write.status,405);
});


test('Partnerships review URLs and art follow the public gate; submissions remain closed',async()=>{
 const {env}=setup();
 const home=readFileSync(new URL('../public/home.html',import.meta.url),'utf8');
 env.ASSETS={fetch:async req=>new Response(new URL(req.url).pathname==='/home.html'?home:'ART',{headers:{'Content-Type':new URL(req.url).pathname.endsWith('.webp')?'image/webp':'text/html'}})};
 for(const path of ['/partnerships/','/partnerships/portfolio/','/partnerships/portfolio/el-limbo/','/partnerships/portfolio/rebel-mix/','/partnerships/assets/hero-male.webp','/partnerships/assets/hero-female.webp','/partnerships/assets/el-limbo/still-02.webp','/partnerships/assets/el-limbo/still-03.webp','/partnerships/assets/el-limbo/still-04.webp','/partnerships/assets/el-limbo/still-05.webp','/partnerships/assets/el-limbo/still-06.webp','/partnerships/assets/libro-vida/certificado-publico.webp']){
  assert.equal((await worker.fetch(new Request(base+path),env)).status,404);
  const res=await worker.fetch(new Request(base+path),{...env,PARTNERSHIPS_PUBLIC_ENABLED:'true'});assert.equal(res.status,200);
  if(path.endsWith('/')){assert.equal(res.headers.get('X-Robots-Tag'),'noindex, nofollow');assert.ok((await res.text()).includes('p-surface'));}
 }
 for(const path of ['/partnerships','/partnerships/portfolio']){const res=await worker.fetch(new Request(base+path+'?lang=en'),env);assert.equal(res.status,308);assert.equal(res.headers.get('Location'),base+path+'/?lang=en');}
 assert.equal((await worker.fetch(new Request(base+'/partnerships/api/contact',{method:'POST'}),{...env,PARTNERSHIPS_PUBLIC_ENABLED:'true',PARTNERSHIPS_CONTACT_ENABLED:'true'})).status,404);
 assert.equal((await worker.fetch(new Request(base+'/partnerships/assets/libro-vida/certificado-publico.pdf'),{...env,PARTNERSHIPS_PUBLIC_ENABLED:'true'})).status,404);
 assert.equal((await worker.fetch(new Request(base+'/partnerships/assets/el-limbo/still-07.webp'),{...env,PARTNERSHIPS_PUBLIC_ENABLED:'true'})).status,404);
});
