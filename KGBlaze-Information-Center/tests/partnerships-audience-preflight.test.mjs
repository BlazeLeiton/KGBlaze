import test from 'node:test';
import assert from 'node:assert/strict';
import {readYouTubeAudienceReport,readTwitchAudienceSnapshot,refreshYouTubeAnalyticsAccess,YOUTUBE_ANALYTICS_SCOPE} from '../src/partnerships-audience-preflight.mjs';
const response=(data,status=200)=>new Response(JSON.stringify(data),{status});
test('YouTube uses authorized owner reports without changing source values',async()=>{
 const r=await readYouTubeAudienceReport({accessToken:'fixture',startDate:'2026-01-01',endDate:'2026-01-31',report:'totals',fetchImpl:async(url,opt)=>{
  const u=new URL(url);assert.equal(u.host,'youtubeanalytics.googleapis.com');assert.equal(u.searchParams.get('ids'),'channel==UCRd_uwPjrsf6Z3CRXwNehEQ');assert.equal(opt.headers.Authorization,'Bearer fixture');assert.equal(u.searchParams.get('metrics'),'views,estimatedMinutesWatched,averageViewDuration');
  return response({columnHeaders:u.searchParams.get('metrics').split(',').map(name=>({name})),rows:[[30124,95646,260]]});
 }});
 assert.equal(r.ok,true);assert.deepEqual(r.rows,[[30124,95646,260]]);assert.equal(JSON.stringify(r).includes('fixture'),false);
});
test('YouTube empty rows remain empty; invalid data or scope errors fail closed',async()=>{
 const params={accessToken:'fixture',startDate:'2026-01-01',endDate:'2026-01-31',report:'demographics'};
 assert.deepEqual((await readYouTubeAudienceReport({...params,fetchImpl:async()=>response({columnHeaders:['ageGroup','gender','viewerPercentage'].map(name=>({name}))})})).rows,[]);
 assert.equal((await readYouTubeAudienceReport({...params,fetchImpl:async()=>response({},403)})).reason,'http_403');
 assert.equal((await readYouTubeAudienceReport({...params,startDate:'2026-02-30',fetchImpl:async()=>{throw Error('unexpected')}})).reason,'invalid_query');
 assert.equal((await readYouTubeAudienceReport({...params,report:'constructor'})).reason,'invalid_query');
});
test('Google refresh requires distinct scoped credentials and does not return refresh secret',async()=>{
 const r=await refreshYouTubeAnalyticsAccess({clientId:'c',clientSecret:'s',refreshToken:'r',fetchImpl:async(url,opt)=>{assert.equal(url,'https://oauth2.googleapis.com/token');assert.equal(opt.body.get('grant_type'),'refresh_token');return response({access_token:'a',token_type:'Bearer',expires_in:3600,scope:YOUTUBE_ANALYTICS_SCOPE});}});
 assert.deepEqual(r,{ok:true,accessToken:'a',expiresIn:3600});
});
test('Twitch validates owner and returns only aggregate follower count and live observation',async()=>{
 const calls=[];const r=await readTwitchAudienceSnapshot({clientId:'c',userToken:'t',fetchImpl:async(url)=>{calls.push(url);if(url.includes('/validate'))return response({user_id:'70386764',client_id:'c'});if(url.includes('/followers'))return response({total:282,data:[{user_name:'private_fixture'}]});return response({data:[]});}});
 assert.equal(calls.length,3);assert.equal(r.followers,282);assert.equal(r.stream,null);assert.equal(r.live,false);assert.equal(JSON.stringify(r).includes('private_fixture'),false);
 const bad=await readTwitchAudienceSnapshot({clientId:'c',userToken:'t',fetchImpl:async()=>response({user_id:'wrong',client_id:'c'})});
 assert.equal(bad.reason,'wrong_owner_or_client');
});

test('Cloudflare-compatible fetch uses manual redirects and rejects 3xx without forwarding credentials',async()=>{
 let calls=0;const fetchImpl=async(url,opt)=>{calls++;assert.equal(opt.redirect,'manual');return new Response(null,{status:302,headers:{Location:'https://example.invalid/'}});};
 const auth=await refreshYouTubeAnalyticsAccess({clientId:'c',clientSecret:'s',refreshToken:'r',fetchImpl});assert.deepEqual(auth,{ok:false,reason:'http_302'});
 const twitch=await readTwitchAudienceSnapshot({clientId:'c',userToken:'t',fetchImpl});assert.deepEqual(twitch,{ok:false,reason:'http_302'});
 const report=await readYouTubeAudienceReport({accessToken:'t',startDate:'2026-01-01',endDate:'2026-01-31',report:'totals',fetchImpl});assert.deepEqual(report,{ok:false,reason:'http_302'});assert.equal(calls,3);
});
