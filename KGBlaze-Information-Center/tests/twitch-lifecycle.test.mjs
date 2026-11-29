import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {handleTwitchLifecycleWebhook,TWITCH_LIFECYCLE_CALLBACK,manageTwitchLifecycle} from '../src/twitch-lifecycle.mjs';
function db(){const s=new DatabaseSync(':memory:');return {prepare(q){const stmt=s.prepare(q);let a=[];return {bind(...v){a=v;return this},async run(){return {meta:{changes:Number(stmt.run(...a).changes)}}},async first(){return stmt.get(...a)??null},async all(){return {results:stmt.all(...a)}}}}}}
const owner='70386764',now=Date.parse('2026-11-28T20:00:00Z'),secret='fixture-webhook-secret-not-real';
const env={DB:db(),TWITCH_LIFECYCLE_EVENTSUB_ENABLED:'true',TWITCH_RECOGNITION_BROADCASTER_ID:owner,TWITCH_EVENTSUB_SECRET:secret};
async function request({kind='notification',type='stream.online',version='1',message='event-1',status='enabled',broadcaster=owner,signatureSecret=secret,stamp=now}={}){
 const ts=new Date(stamp).toISOString(),body=JSON.stringify({subscription:{type,version,status,condition:{broadcaster_user_id:broadcaster},transport:{method:'webhook',callback:TWITCH_LIFECYCLE_CALLBACK}},challenge:'challenge-test',event:{broadcaster_user_id:broadcaster,id:'123',category_name:'VRChat'}});
 const enc=new TextEncoder(),key=await crypto.subtle.importKey('raw',enc.encode(signatureSecret),{name:'HMAC',hash:'SHA-256'},false,['sign']);const mac=new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode(message+ts+body)));
 return new Request(TWITCH_LIFECYCLE_CALLBACK,{method:'POST',body,headers:{'Twitch-Eventsub-Message-Id':message,'Twitch-Eventsub-Message-Timestamp':ts,'Twitch-Eventsub-Message-Signature':'sha256='+[...mac].map(x=>x.toString(16).padStart(2,'0')).join(''),'Twitch-Eventsub-Message-Type':kind,'Twitch-Eventsub-Subscription-Type':type,'Twitch-Eventsub-Subscription-Version':version}});
}
test('EventSub is disabled by default and verifies challenge, signatures, owner, version, age and durable deduplication',async()=>{
 assert.equal((await handleTwitchLifecycleWebhook(await request(),{...env,TWITCH_LIFECYCLE_EVENTSUB_ENABLED:'false'},{now})).status,404);
 const challenge=await handleTwitchLifecycleWebhook(await request({kind:'webhook_callback_verification',status:'webhook_callback_verification_pending'}),env,{now});assert.equal(challenge.status,200);assert.equal(await challenge.text(),'challenge-test');
 assert.equal((await handleTwitchLifecycleWebhook(await request({signatureSecret:'wrong-secret-value'}),env,{now})).status,403);
 assert.equal((await handleTwitchLifecycleWebhook(await request({broadcaster:'99'}),env,{now})).status,403);
 assert.equal((await handleTwitchLifecycleWebhook(await request({type:'channel.update',version:'1'}),env,{now})).status,403);
 assert.equal((await handleTwitchLifecycleWebhook(await request({stamp:now-700000}),env,{now})).status,403);
 for(let i=0;i<2;i++)assert.equal((await handleTwitchLifecycleWebhook(await request(),env,{now})).status,204);
 assert.equal((await handleTwitchLifecycleWebhook(await request({type:'channel.update',version:'2',message:'event-2'}),env,{now})).status,204);
 assert.equal((await env.DB.prepare('SELECT COUNT(*) n FROM twitch_lifecycle_events').first()).n,2);
 assert.equal((await manageTwitchLifecycle({...env,TWITCH_EVENTSUB_SECRET:undefined})).ok,false);
});

import worker from '../src/worker.mjs';
import {routePortalRequest} from '../src/portal-route.mjs';
test('canonical private lifecycle/history routes reach authentication; root aliases and other methods stay blocked',async()=>{
 const base='https://kgblaze.dpdns.org',env={ADMIN_TOKEN:'fixture-admin',DB:db()},headers={Authorization:'Bearer fixture-admin'};
 for(const route of ['twitch-eventsub','twitch-history']){
  const path='/departures/api/admin/partnerships/'+route;
  for(const method of ['GET','POST']){
   const req=new Request(base+path,{method});
   assert.equal(new URL(routePortalRequest(req).request.url).pathname,'/api/admin/partnerships/'+route);
   assert.equal((await worker.fetch(req,env,{})).status,401);
  }
  assert.equal((await worker.fetch(new Request(base+path,{method:'PUT',headers}),env,{})).status,405);
  assert.equal((await worker.fetch(new Request(base+'/api/admin/partnerships/'+route,{headers}),env,{})).status,404);
  assert.equal((await worker.fetch(new Request(base+path,{method:'POST',headers}),env,{})).status,400);
  assert.equal((await worker.fetch(new Request(base+path,{headers:{...headers,Origin:'https://example.org'}}),env,{})).status,403);
 }
 const get=await worker.fetch(new Request(base+'/departures/api/admin/partnerships/twitch-eventsub',{headers}),env,{});
 assert.equal(get.status,503);assert.equal((await get.json()).reason,'disabled_or_secret_missing');
});

test('EventSub management separates app token failures, list failures and registration; never returns upstream secrets',async()=>{
 const configured={...env,TWITCH_CLIENT_ID:'lifecycle-management-fixture',TWITCH_CLIENT_SECRET:'fixture-client-secret'};
 let mode='token-fail',calls=[];
 const fetchImpl=async(url,init)=>{
  calls.push({url,method:init.method||'GET',redirect:init.redirect});
  assert.equal(init.redirect,'manual');
  if(url.includes('id.twitch.tv'))return mode==='token-fail'?Response.json({message:'secret must not escape'},{status:401}):Response.json({access_token:'fixture-token',expires_in:3600});
  if(mode==='list-fail')throw Error('secret must not escape');
  if(mode==='list-http')return Response.json({message:'secret must not escape'},{status:403});
  if(mode==='list-json')return new Response('not JSON');
  if(mode==='list-schema')return Response.json({});
  if(init.method==='POST')return Response.json({data:[]},{status:202});
  return Response.json({data:[],pagination:{}});
 };
 for(const [m,reason] of [['token-fail','app_token_unavailable'],['list-fail','eventsub_list_fetch_failed'],['list-http','eventsub_list_http_403'],['list-json','eventsub_list_invalid_json'],['list-schema','eventsub_list_invalid_schema']]){
  mode=m;assert.deepEqual(await manageTwitchLifecycle(configured,{fetchImpl,now}),{ok:false,reason});
 }
 mode='success';const r=await manageTwitchLifecycle(configured,{register:true,fetchImpl,now});assert.deepEqual(r,{ok:true,states:{'stream.online':'registration_requested','stream.offline':'registration_requested','channel.update':'registration_requested'}});assert.equal(calls.filter(x=>x.method==='POST'&&x.url.includes('eventsub')).length,3);
});
