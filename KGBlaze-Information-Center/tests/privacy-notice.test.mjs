import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.mjs';
import {routePortalRequest} from '../src/portal-route.mjs';
const base='https://kgblaze.dpdns.org';
test('canonical legal pages are direct 200 responses, multilingual and read-only',async()=>{
 for(const [path,expected,crosslink] of [['/privacy/',/Google API Services User Data Policy/,'/terms-of-service/'],['/terms-of-service/',/YouTube Terms of Service/,'/privacy/']]){
  const res=await worker.fetch(new Request(base+path),{},{});assert.equal(res.status,200);assert.equal(res.headers.get('Location'),null);
  const html=await res.text();assert.match(html,/KGBlaze Integrated Services/);assert.match(html,expected);for(const lang of ['es','en','ja'])assert.ok(html.includes('id="'+lang+'"'));
  assert.ok(html.includes('href="'+crosslink+'"'));assert.doesNotMatch(html,/<script|<form/);
  const h=await worker.fetch(new Request(base+path,{method:'HEAD'}),{},{});assert.equal(h.status,200);assert.equal(await h.text(),'');
  assert.equal(routePortalRequest(new Request(base+path,{method:'POST'})).response.status,405);
 }
 for(const [path,target] of [['/privacy','/privacy/'],['/privacy-notice/','/privacy/'],['/terms-of-service','/terms-of-service/'],['/tos/','/terms-of-service/']]){
  const res=await worker.fetch(new Request(base+path+'?lang=ja'),{},{});assert.equal(res.status,307);assert.equal(res.headers.get('Location'),base+target+'?lang=ja');
 }
 assert.equal(routePortalRequest(new Request(base+'/privacy-other/')).response.status,404);
});
