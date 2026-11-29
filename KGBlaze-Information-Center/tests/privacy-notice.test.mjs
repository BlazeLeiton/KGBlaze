import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.mjs';
import {routePortalRequest} from '../src/portal-route.mjs';
const base='https://kgblaze.dpdns.org';
test('temporary privacy URLs redirect to a real same-domain notice',async()=>{
 for(const path of ['/privacy','/privacy/','/privacy-notice']){
  const r=await worker.fetch(new Request(base+path+'?lang=ja'),{},{});
  assert.equal(r.status,307);assert.equal(r.headers.get('Location'),base+'/privacy-notice/?lang=ja');
  assert.equal(r.headers.get('Cache-Control'),'no-store');
 }
 const r=await worker.fetch(new Request(base+'/privacy-notice/'),{},{});
 assert.equal(r.status,200);const html=await r.text();
 assert.match(html,/KGBlaze Integrated Services/);assert.match(html,/Google API Services User Data Policy/);assert.match(html,/id="ja"/);
 assert.doesNotMatch(html,/<script|<form/);
 const h=await worker.fetch(new Request(base+'/privacy-notice/',{method:'HEAD'}),{},{});assert.equal(h.status,200);assert.equal(await h.text(),'');
 for(const path of ['/privacy/','/privacy-notice/'])assert.equal(routePortalRequest(new Request(base+path,{method:'POST'})).response.status,405);
 assert.equal(routePortalRequest(new Request(base+'/privacy-other/')).response.status,404);
});
