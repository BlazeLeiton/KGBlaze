import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {syncTwitchHistory,readTwitchHistory,deleteTwitchHistory} from '../src/twitch-history.mjs';
function db(){const s=new DatabaseSync(':memory:');return {prepare(q){const stmt=s.prepare(q);let a=[];return {bind(...v){a=v;return this},async run(){return {meta:{changes:Number(stmt.run(...a).changes)}}},async first(){return stmt.get(...a)??null},async all(){return {results:stmt.all(...a)}}}}}}
const start=Date.parse('2026-11-28T20:00:00Z'),owner='70386764';
test('private sampled Twitch history uses app token, aggregates adjacent samples only and deletes',async()=>{
 const env={DB:db(),TWITCH_HISTORY_ENABLED:'true',TWITCH_CLIENT_ID:'history-test-client',TWITCH_CLIENT_SECRET:'secret-fixture',TWITCH_RECOGNITION_BROADCASTER_ID:owner};let live=2,fail=false;
 const fetchImpl=async(url,opts)=>{const u=new URL(url);if(u.hostname==='id.twitch.tv')return Response.json({access_token:'fixture-token',expires_in:3600});assert.equal(opts.headers.Authorization,'Bearer fixture-token');let data=[];
 if(u.pathname.endsWith('/streams')){if(fail)return Response.json({}, {status:503});data=live===null?[]:[{id:'123',user_id:owner,type:'live',viewer_count:live,started_at:new Date(start).toISOString(),game_name:'VRChat'}];}
 if(u.pathname.endsWith('/channels'))data=[{broadcaster_id:owner,title:'test',game_name:'VRChat',broadcaster_language:'es',tags:[]}];
 if(u.pathname.endsWith('/videos'))data=[{id:'456',user_id:owner,stream_id:'123',title:'VOD',created_at:new Date(start).toISOString(),duration:'1h',view_count:4,type:'archive'}];
 if(u.pathname.endsWith('/clips'))data=[{id:'Clip1',broadcaster_id:owner,creator_name:'DO_NOT_STORE',video_id:'456',title:'Clip',created_at:new Date(start).toISOString(),duration:30,view_count:2,game_id:'1'}];return Response.json({data,pagination:{}});};
 const sync=n=>syncTwitchHistory(env,{now:new Date(start+n*300000),fetchImpl});
 assert.equal((await sync(0)).ok,true);live=4;assert.equal((await sync(1)).ok,true);fail=true;assert.equal((await sync(2)).ok,false);fail=false;live=8;assert.equal((await sync(3)).ok,true);live=null;assert.equal((await sync(4)).ok,true);
 const r=await readTwitchHistory(env,{now:new Date(start+4*300000)});assert.equal(r.ok,true);assert.equal(r.summary.observedSlots,4);assert.equal(r.summary.liveSlots,3);assert.equal(r.summary.coveredSeconds,300);assert.equal(r.summary.viewerSecondsEstimate,900);assert.equal(r.summary.peakObserved,8);assert.equal(r.categories[0].category,'VRChat');assert.equal(r.daily[0].videos.items.length,1);assert.equal(r.daily[0].clips.items.length,1);assert.ok(!JSON.stringify(r).includes('DO_NOT_STORE'));assert.ok(!JSON.stringify(r).includes('fixture-token'));
 assert.equal((await deleteTwitchHistory(env)).ok,true);assert.equal((await readTwitchHistory(env,{now:new Date(start+4*300000)})).summary.observedSlots,0);
 assert.equal((await syncTwitchHistory({...env,TWITCH_HISTORY_ENABLED:'false'},{now:new Date(start),fetchImpl})).ok,false);
});
