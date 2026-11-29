import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.mjs';
import {readYouTubeAudience,syncPartnershipsAudience,readPartnershipsAudience,deletePartnershipsAudience} from '../src/partnerships-audience.mjs';
import {DatabaseSync} from 'node:sqlite';
const response=(d,status=200)=>new Response(JSON.stringify(d),{status});
const owner='UCRd_uwPjrsf6Z3CRXwNehEQ',now=new Date('2026-11-29T03:00:00Z');
const envBase={YOUTUBE_CHANNEL_ID:owner,YOUTUBE_API_KEY:'fixture-key',YOUTUBE_ANALYTICS_CLIENT_ID:'fixture-client',YOUTUBE_ANALYTICS_CLIENT_SECRET:'fixture-secret',YOUTUBE_ANALYTICS_REFRESH_TOKEN:'fixture-refresh',PARTNERSHIPS_YOUTUBE_ENABLED:'true',PARTNERSHIPS_TWITCH_ENABLED:'true'};
function db(){
 const sql=new DatabaseSync(':memory:');
 return {prepare(query){const stmt=sql.prepare(query);let args=[];return {bind(...a){args=a;return this},async run(){const r=stmt.run(...args);return {meta:{changes:Number(r.changes)}}},async first(){return stmt.get(...args)??null},async all(){return {results:stmt.all(...args)}}}}};
}
function provider(calls,deny=false){return async(url,options={})=>{
 assert.equal(options.redirect,'manual','Cloudflare Workers rejects redirect:error');
 const u=new URL(url);calls.push(u.hostname+u.pathname);
 if(u.hostname==='oauth2.googleapis.com'){assert.equal(options.body.get('refresh_token'),'fixture-refresh');return deny?response({},400):response({access_token:'fixture-access',token_type:'Bearer',expires_in:3600});}
 if(u.hostname==='www.googleapis.com'){return response({items:[{id:owner,snippet:{publishedAt:'2018-01-01T12:00:00Z'},statistics:{hiddenSubscriberCount:false,subscriberCount:'1230'}}]});}
 assert.equal(u.hostname,'youtubeanalytics.googleapis.com');assert.equal(options.headers.Authorization,'Bearer fixture-access');
 assert.equal(u.searchParams.get('ids'),'channel=='+owner);
 const m=u.searchParams.get('metrics').split(','),d=(u.searchParams.get('dimensions')||'').split(',').filter(Boolean);
 assert.ok(!m.includes('subscribersGained')&&!m.includes('subscribersLost'));
 const values=d[0]==='country'?['MX',123,456]:d[0]==='ageGroup'?['age18-24','female',33.3]:[30039,95489,261];
 return response({columnHeaders:[...d,...m].map(name=>({name})),rows:[values]});
}}
test('official annual and lifetime reports, country, demographics and rounded current subscriber count',async()=>{
 const calls=[];const result=await readYouTubeAudience(envBase,{now,fetchImpl:provider(calls)});
 assert.equal(result.ok,true);assert.equal(result.subscribers,1230);assert.equal(result.subscriberCountRounded,true);assert.equal(result.reports.annual.requestedEndDate,'2026-11-27');assert.equal(result.reports.lifetime.requestedStartDate,'2018-01-01');
 assert.equal(calls.length,6);assert.equal(JSON.stringify(result).includes('fixture-'),false);
});
test('private D1 daily collection, provider isolation, cooldown, invalid grant purges snapshot and explicit deletion',async()=>{
 const env={...envBase,DB:db()},calls=[];
 const a=await syncPartnershipsAudience(env,{now,fetchImpl:provider(calls)});assert.equal(a.ok,true);assert.equal(a.outcome.youtube,'ok');assert.equal(a.outcome.twitch,'disabled_or_not_configured');
 const b=await syncPartnershipsAudience(env,{now:new Date(+now+300000),fetchImpl:provider(calls)});assert.equal(b.outcome.youtube,'already_collected');assert.equal(calls.length,6);
 const status=await readPartnershipsAudience(env,{now});assert.equal(status.providers.youtube.snapshot.subscribers,1230);assert.equal(status.providers.twitch.snapshot,null);
 const c=await syncPartnershipsAudience(env,{now:new Date(+now+3600000),manual:true,fetchImpl:provider(calls,true)});assert.equal(c.outcome.youtube,'oauth_http_400');
 assert.equal((await readPartnershipsAudience(env,{now})).providers.youtube.snapshot,null);
 assert.equal((await deletePartnershipsAudience(env)).ok,true);
});
test('private API requires admin bearer, rejects public aliases and cross-origin, explicit action confirmation',async()=>{
 const env={...envBase,DB:db(),ADMIN_TOKEN:'fixture-admin'};
 const base='https://kgblaze.dpdns.org',path='/departures/api/admin/partnerships/audience',auth={Authorization:'Bearer fixture-admin'};
 assert.equal((await worker.fetch(new Request(base+path),env,{})).status,401);
 assert.equal((await worker.fetch(new Request(base+'/api/admin/partnerships/audience',{headers:auth}),env,{})).status,404);
 assert.equal((await worker.fetch(new Request(base+path,{headers:{...auth,Origin:'https://other.example'}}),env,{})).status,403);
 assert.equal((await worker.fetch(new Request(base+path+'?action=delete',{method:'POST',headers:auth}),env,{})).status,400);
 await deletePartnershipsAudience(env);
 const res=await worker.fetch(new Request(base+path,{headers:auth}),env,{});assert.equal(res.status,200);assert.equal(res.headers.get('Cache-Control'),'no-store');
 const d=await res.json();assert.equal(d.private,true);assert.equal(d.providers.youtube.snapshot,null);
});
