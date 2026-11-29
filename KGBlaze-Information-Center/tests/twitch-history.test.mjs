import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {syncTwitchHistory,readTwitchHistory,deleteTwitchHistory} from '../src/twitch-history.mjs';
function db(){const s=new DatabaseSync(':memory:');return {prepare(q){const stmt=s.prepare(q);let a=[];return {bind(...v){a=v;return this},async run(){return {meta:{changes:Number(stmt.run(...a).changes)}}},async first(){return stmt.get(...a)??null},async all(){return {results:stmt.all(...a)}}}}}}
const start=Date.parse('2026-11-28T20:00:00Z'),owner='70386764';
test('private sampled Twitch history uses app token, aggregates adjacent samples only and deletes',async()=>{
 const env={DB:db(),TWITCH_HISTORY_ENABLED:'true',TWITCH_CLIENT_ID:'history-test-client',TWITCH_CLIENT_SECRET:'secret-fixture',TWITCH_RECOGNITION_BROADCASTER_ID:owner};let live=2,fail=false;
 const fetchImpl=async(url,opts)=>{const u=new URL(url);if(u.hostname==='id.twitch.tv')return Response.json({access_token:'fixture-token',expires_in:3600});assert.equal(opts.headers.Authorization,'Bearer fixture-token');let data=[];
 assert.ok(!u.pathname.endsWith('/streams'),'history must not poll Get Streams independently');
 if(u.pathname.endsWith('/channels'))data=[{broadcaster_id:owner,title:'test',game_name:'VRChat',broadcaster_language:'es',tags:[]}];
 if(u.pathname.endsWith('/videos'))data=[{id:'456',user_id:owner,stream_id:'123',title:'VOD',created_at:new Date(start).toISOString(),duration:'1h',view_count:4,type:'archive'}];
 if(u.pathname.endsWith('/users/extensions'))return Response.json({data:{panel:{1:{active:true,id:'ext1',name:'Discord',version:'1.0.0'},2:{active:false},3:{active:false}},overlay:{},component:{}}});
 if(u.pathname.endsWith('/bits/cheermotes'))data=[{prefix:'Cheer',type:'global_first_party',tiers:[{min_bits:1}]}];
 if(u.pathname.endsWith('/clips'))data=[{id:'Clip1',broadcaster_id:owner,creator_name:'DO_NOT_STORE',video_id:'456',title:'Clip',created_at:new Date(start).toISOString(),duration:30,view_count:2,game_id:'1'}];return Response.json({data,pagination:{}});};
 const sync=n=>syncTwitchHistory(env,{now:new Date(start+n*300000),fetchImpl,observation:fail?undefined:live===null?null:{id:'123',category:'VRChat',viewers:live,startedAt:new Date(start).toISOString()}});
 assert.equal((await sync(0)).ok,true);live=4;assert.equal((await sync(1)).ok,true);fail=true;assert.equal((await sync(2)).ok,true);fail=false;live=8;assert.equal((await sync(3)).ok,true);live=null;assert.equal((await sync(4)).ok,true);
 const r=await readTwitchHistory(env,{now:new Date(start+4*300000)});assert.equal(r.ok,true);assert.equal(r.summary.observedSlots,3);assert.equal(r.summary.liveSlots,3);assert.equal(r.summary.coveredSeconds,300);assert.equal(r.summary.viewerSecondsEstimate,900);assert.equal(r.summary.peakObserved,8);assert.equal(r.categories[0].category,'VRChat');assert.equal(r.daily[0].videos.items.length,1);assert.equal(r.daily[0].clips.items.length,1);assert.equal(r.daily[0].extensions.slots[0].name,'Discord');assert.equal(r.daily[0].cheermotes.items[0].tiers[0],1);assert.equal(r.followersHistory.length,1);assert.ok(!JSON.stringify(r).includes('DO_NOT_STORE'));assert.ok(!JSON.stringify(r).includes('fixture-token'));
 assert.equal((await deleteTwitchHistory(env)).ok,true);assert.equal((await readTwitchHistory(env,{now:new Date(start+4*300000)})).summary.observedSlots,0);
 assert.equal((await syncTwitchHistory({...env,TWITCH_HISTORY_ENABLED:'false'},{now:new Date(start),fetchImpl})).ok,false);
});

test('shared observation records no additional requests or offline samples between metadata slots',async()=>{
 const env={DB:db(),TWITCH_HISTORY_ENABLED:'true',TWITCH_CLIENT_ID:'history-offline-fixture',TWITCH_CLIENT_SECRET:'fixture',TWITCH_RECOGNITION_BROADCASTER_ID:owner};
 const fetchImpl=async()=>{throw Error('no API call expected')};
 for(const observation of [undefined,null,{id:'123',category:'VRChat',viewers:0,startedAt:new Date(start).toISOString()}]){
  const result=await syncTwitchHistory(env,{now:new Date(start+300000),observation,fetchImpl});assert.equal(result.ok,true);
 }
 const r=await readTwitchHistory(env,{now:new Date(start+300000)});assert.equal(r.summary.observedSlots,1);assert.equal(r.summary.peakObserved,0);
});

test('daily metadata never runs before 09:00 UTC; observation sampling stays independent',async()=>{const env={DB:db(),TWITCH_HISTORY_ENABLED:'true',TWITCH_CLIENT_ID:'history-schedule-fixture',TWITCH_CLIENT_SECRET:'fixture',TWITCH_RECOGNITION_BROADCASTER_ID:owner};let calls=0;const fetchImpl=async()=>{calls++;throw Error('unavailable')};const t=new Date('2026-11-29T08:00:00Z');assert.equal((await syncTwitchHistory(env,{now:t,fetchImpl})).ok,true);assert.equal(calls,0);const at=new Date('2026-11-29T09:00:00Z');assert.equal((await syncTwitchHistory(env,{now:at,fetchImpl,metadata:false})).ok,true);assert.equal(calls,0);});
