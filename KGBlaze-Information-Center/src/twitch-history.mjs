// Private, prospective Twitch aggregates. No owner OAuth changes, chat, or public projection.
import {twitchToken} from './active-broadcasts.mjs';
const OWNER='70386764', STEP=300000, DAY=86400000, TTL=90*DAY;
const bad=reason=>({ok:false,reason});
const num=v=>Number.isSafeInteger(v)&&v>=0;
const str=(v,max=150)=>typeof v==='string'?v.slice(0,max):'';
const id=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(v);
const date=v=>typeof v==='string'&&Number.isFinite(Date.parse(v));
const valid=env=>env.TWITCH_HISTORY_ENABLED==='true'&&env.DB?.prepare&&env.TWITCH_RECOGNITION_BROADCASTER_ID===OWNER&&env.TWITCH_CLIENT_ID&&env.TWITCH_CLIENT_SECRET;
async function ensure(db){
 await db.prepare("CREATE TABLE IF NOT EXISTS twitch_history_samples (slot_ms INTEGER PRIMARY KEY, stream_id TEXT, category TEXT, viewers INTEGER, started_at TEXT)").run();
 await db.prepare("CREATE TABLE IF NOT EXISTS twitch_history_daily (day_ms INTEGER PRIMARY KEY, payload TEXT NOT NULL)").run();
}
async function helix(env,fetchImpl,token,path,params){
 const url=new URL('https://api.twitch.tv/helix/'+path);
 for(const [k,v] of Object.entries(params))url.searchParams.set(k,v);
 const res=await fetchImpl(url.toString(),{headers:{'Client-Id':env.TWITCH_CLIENT_ID,Authorization:'Bearer '+token},redirect:'manual'});
 if(!res.ok)throw Error('provider_http_'+res.status);
 const d=await res.json();
 if(path==='schedule'){if(!d?.data||!Array.isArray(d.data.segments))throw Error('invalid_provider_response');}else if(path==='users/extensions'){if(!d?.data||typeof d.data.panel!=='object'||d.data.panel===null)throw Error('invalid_provider_response');}else if(!Array.isArray(d?.data))throw Error('invalid_provider_response');
 return d;
}
async function list(env,fetchImpl,token,path,params,normalize){
 const items=new Map();let cursor=null,complete=false;
 // Bounded pagination. Never label a truncated or failed response complete.
 for(let page=0;page<3;page++){
  const d=await helix(env,fetchImpl,token,path,{...params,first:100,...(cursor?{after:cursor}:{})});
  for(const raw of d.data){const v=normalize(raw);if(!v)throw Error('invalid_provider_response');items.set(v.id,v);}
  const next=d.pagination?.cursor;
  if(!next){complete=true;break;}
  if(typeof next!=='string'||next===cursor)break;
  cursor=next;
 }
 return {complete,items:[...items.values()]};
}
const video=v=>v?.user_id===OWNER&&id(v.id)&&num(v.view_count)&&date(v.created_at)?{id:v.id,streamId:id(v.stream_id)?v.stream_id:null,title:str(v.title),createdAt:v.created_at,duration:str(v.duration,30),views:v.view_count,type:str(v.type,20)}:null;
const clip=v=>v?.broadcaster_id===OWNER&&id(v.id)&&num(v.view_count)&&date(v.created_at)&&Number.isFinite(v.duration)&&v.duration>=0?{id:v.id,videoId:id(v.video_id)?v.video_id:null,title:str(v.title),createdAt:v.created_at,durationSeconds:v.duration,views:v.view_count,gameId:str(v.game_id,40)}:null;
async function daily(env,fetchImpl,token,time,day){
 const existing=await env.DB.prepare("SELECT day_ms FROM twitch_history_daily WHERE day_ms=?").bind(day).first();
 if(existing)return;
 const run=async f=>{try{return {ok:true,...await f()}}catch{return {ok:false,reason:'provider_unavailable'}}};
 const [channel,videos,clips,profile,schedule,teams,emotes,badges,extensions,cheermotes]=await Promise.all([
  run(async()=>{const d=await helix(env,fetchImpl,token,'channels',{broadcaster_id:OWNER});const c=d.data[0];if(d.data.length!==1||c.broadcaster_id!==OWNER)throw Error('wrong_owner');return {title:str(c.title),category:str(c.game_name),language:str(c.broadcaster_language,20),tags:Array.isArray(c.tags)?c.tags.filter(x=>typeof x==='string').slice(0,10).map(x=>str(x,40)):[]};}),
  run(()=>list(env,fetchImpl,token,'videos',{user_id:OWNER,type:'archive',period:'all'},video)),
  run(()=>list(env,fetchImpl,token,'clips',{broadcaster_id:OWNER,started_at:new Date(time-TTL).toISOString(),ended_at:new Date(time).toISOString()},clip)),
  run(async()=>{const d=await helix(env,fetchImpl,token,'users',{id:OWNER});const u=d.data[0];if(d.data.length!==1||u.id!==OWNER)throw Error('wrong_owner');return {displayName:str(u.display_name),broadcasterType:str(u.broadcaster_type,20),createdAt:date(u.created_at)?u.created_at:null};}),
  run(async()=>{const d=await helix(env,fetchImpl,token,'schedule',{broadcaster_id:OWNER,first:25,start_time:new Date(time).toISOString()});if(d.data.broadcaster_id!==OWNER)throw Error('wrong_owner');return {complete:!d.pagination?.cursor,segments:d.data.segments.slice(0,25).filter(v=>typeof v.id==='string'&&/^[A-Za-z0-9_+\/=-]{1,512}$/.test(v.id)&&date(v.start_time)&&date(v.end_time)).map(v=>({id:v.id,start:v.start_time,end:v.end_time,title:str(v.title),category:str(v.category?.name),cancelledUntil:date(v.canceled_until)?v.canceled_until:null}))};}),
  run(async()=>{const d=await helix(env,fetchImpl,token,'teams/channel',{broadcaster_id:OWNER});return {items:d.data.slice(0,100).filter(v=>v.broadcaster_id===OWNER&&id(v.id)).map(v=>({id:v.id,name:str(v.team_name),displayName:str(v.team_display_name)}))};}),
  run(async()=>{const d=await helix(env,fetchImpl,token,'chat/emotes',{broadcaster_id:OWNER});return {items:d.data.slice(0,200).filter(v=>id(v.id)).map(v=>({id:v.id,name:str(v.name,80),type:str(v.emote_type,30),tier:str(v.tier,10)}))};}),
  run(async()=>{const d=await helix(env,fetchImpl,token,'chat/badges',{broadcaster_id:OWNER});return {sets:d.data.slice(0,100).filter(v=>id(v.set_id)).map(v=>({id:v.set_id,versions:Array.isArray(v.versions)?v.versions.slice(0,30).filter(x=>id(x.id)).map(x=>({id:x.id,title:str(x.title,100)})):[]}))};}),
  run(async()=>{const d=await helix(env,fetchImpl,token,'users/extensions',{user_id:OWNER});const slots=[];for(const kind of ['panel','overlay','component'])for(const [slot,v] of Object.entries(d.data[kind]||{})){if(v?.active===true&&id(v.id))slots.push({kind,slot:str(slot,4),id:v.id,name:str(v.name),version:str(v.version,30)});}return {slots:slots.slice(0,6)};}),
  run(async()=>{const d=await helix(env,fetchImpl,token,'bits/cheermotes',{broadcaster_id:OWNER});return {items:d.data.slice(0,100).filter(v=>typeof v.prefix==='string').map(v=>({prefix:str(v.prefix,80),type:str(v.type,40),tiers:Array.isArray(v.tiers)?v.tiers.slice(0,20).filter(x=>num(x.min_bits)).map(x=>x.min_bits):[]}))};})
 ]);
 // Reuse already-authorized daily follower observation; no membership token access here.
 let followers=null;
 try{const r=await env.DB.prepare("SELECT observed_ms,payload_json FROM partnerships_audience_latest WHERE provider='twitch'").first();if(r?.observed_ms>=day&&r.observed_ms<=time){const d=JSON.parse(r.payload_json);if(d.source==='twitch_helix'&&num(d.followers))followers=d.followers;}}catch{}
 if(![channel,videos,clips,profile,schedule,teams,emotes,badges,extensions,cheermotes].some(x=>x.ok)&&followers===null)return;
 await env.DB.prepare("INSERT OR IGNORE INTO twitch_history_daily(day_ms,payload) VALUES (?,?)").bind(day,JSON.stringify({source:'twitch_helix',observedAt:new Date(time).toISOString(),followers,channel,videos,clips,profile,schedule,teams,emotes,badges,extensions,cheermotes})).run();
}
export async function syncTwitchHistory(env,{now=new Date(),slot=now,fetchImpl=fetch,observation,metadata=true}={}){
 if(!valid(env)||!Number.isFinite(+now)||!Number.isFinite(+slot))return bad('disabled_or_not_configured');
 const time=+now,t=Math.floor(+slot/STEP)*STEP,day=Math.floor(time/DAY)*DAY;
 if(t>time||time-t>STEP*2)return bad('invalid_slot');
 try{
  await ensure(env.DB);
  // Prune daily, even if Twitch fails. No unbounded retention.
  if(new Date(t).getUTCMinutes()===0){
   await env.DB.prepare("DELETE FROM twitch_history_samples WHERE slot_ms<?").bind(time-TTL).run();
   await env.DB.prepare("DELETE FROM twitch_history_daily WHERE day_ms<?").bind(time-TTL).run();
   if(env.TWITCH_LIFECYCLE_EVENTSUB_ENABLED==='true'){await env.DB.prepare("CREATE TABLE IF NOT EXISTS twitch_lifecycle_events (message_id TEXT PRIMARY KEY, observed_ms INTEGER NOT NULL, kind TEXT NOT NULL, event_type TEXT NOT NULL, stream_id TEXT, category TEXT)").run();await env.DB.prepare("DELETE FROM twitch_lifecycle_events WHERE observed_ms<?").bind(time-TTL).run();}
  }
  // undefined = failed/no Terminal observation; null = confirmed offline. Neither writes a sample.
  const s=observation;
  if(s!==null&&s!==undefined){
   if(!id(s.id)||!num(s.viewers)||!date(s.startedAt)||Date.parse(s.startedAt)>time+30000)return bad('invalid_stream_response');
   await env.DB.prepare("INSERT OR IGNORE INTO twitch_history_samples(slot_ms,stream_id,category,viewers,started_at) VALUES (?,?,?,?,?)").bind(t,s.id,str(s.category),s.viewers,s.startedAt).run();
  }
  if(metadata&&new Date(t).getUTCHours()>=9&&new Date(t).getUTCMinutes()===0){
   const existing=await env.DB.prepare("SELECT day_ms FROM twitch_history_daily WHERE day_ms=?").bind(day).first();
   if(!existing){const token=await twitchToken(env,fetchImpl,time);await daily(env,fetchImpl,token,time,day);}
  }
  return {ok:true};
 }catch{return bad('collection_unavailable');}
}
export async function readTwitchHistory(env,{now=new Date()}={}){
 if(!env.DB||!Number.isFinite(+now))return bad('not_configured');
 try{
  // Only adjacent observations of the same stream are integrated. Missing slots,
  // offline samples and category transitions are never treated as zero or extrapolated.
  const cte="WITH x AS (SELECT *,LAG(slot_ms) OVER(ORDER BY slot_ms) AS prev_slot,LAG(stream_id) OVER(ORDER BY slot_ms) AS prev_stream,LAG(viewers) OVER(ORDER BY slot_ms) AS prev_viewers,LAG(category) OVER(ORDER BY slot_ms) AS prev_category FROM twitch_history_samples WHERE slot_ms>=? AND slot_ms<=?), y AS (SELECT *,CASE WHEN stream_id IS NOT NULL AND stream_id=prev_stream AND slot_ms-prev_slot=300000 THEN 300 ELSE 0 END AS covered FROM x)";
  const args=[+now-TTL,+now];
  const summary=await env.DB.prepare(cte+" SELECT COUNT(*) AS observedSlots,COUNT(stream_id) AS liveSlots,COUNT(DISTINCT stream_id) AS observedStreams,MAX(viewers) AS peakObserved,SUM(covered) AS coveredSeconds,SUM(CASE WHEN covered>0 THEN covered*(viewers+prev_viewers)/2.0 ELSE 0 END) AS viewerSecondsEstimate,MIN(slot_ms) AS firstObservedMs,MAX(slot_ms) AS lastObservedMs FROM y").bind(...args).first();
  const categories=(await env.DB.prepare(cte+" SELECT category,COUNT(*) AS liveSamples,MAX(viewers) AS peakObserved,SUM(CASE WHEN category=prev_category THEN covered ELSE 0 END) AS coveredSeconds,SUM(CASE WHEN category=prev_category AND covered>0 THEN covered*(viewers+prev_viewers)/2.0 ELSE 0 END) AS viewerSecondsEstimate FROM y WHERE stream_id IS NOT NULL GROUP BY category ORDER BY viewerSecondsEstimate DESC").bind(...args).all()).results;
  const rows=(await env.DB.prepare("SELECT day_ms,payload FROM twitch_history_daily WHERE day_ms>=? ORDER BY day_ms DESC LIMIT 7").bind(+now-TTL).all()).results;
  const followersHistory=(await env.DB.prepare("SELECT day_ms,json_extract(payload,'$.followers') AS followers FROM twitch_history_daily WHERE day_ms>=? AND day_ms<=? ORDER BY day_ms").bind(...args).all()).results.map(r=>({day:new Date(r.day_ms).toISOString().slice(0,10),followers:r.followers}));
  let lifecycle=[];
  try{lifecycle=(await env.DB.prepare("SELECT observed_ms,kind,event_type,stream_id,category FROM twitch_lifecycle_events WHERE observed_ms>=? AND observed_ms<=? ORDER BY observed_ms DESC LIMIT 100").bind(...args).all()).results;}catch{}
  return {ok:true,lifecycle,followersHistory,private:true,source:'twitch_helix_sampled',retentionDays:90,intervalSeconds:300,dailyResponseLimit:7,summary,categories,daily:rows.map(r=>({day:new Date(r.day_ms).toISOString().slice(0,10),...JSON.parse(r.payload)})),limitations:['not_official_creator_analytics','no_unique_viewers_or_demographics','gaps_and_boundaries_not_estimated','vod_and_clip_lists_bounded']};
 }catch{return bad('private_storage_unavailable_or_not_initialized');}
}
export async function deleteTwitchHistory(env){
 if(!env.DB)return bad('not_configured');
 try{await ensure(env.DB);await env.DB.prepare("DELETE FROM twitch_history_samples").run();await env.DB.prepare("DELETE FROM twitch_history_daily").run();await env.DB.prepare("CREATE TABLE IF NOT EXISTS twitch_lifecycle_events (message_id TEXT PRIMARY KEY, observed_ms INTEGER NOT NULL, kind TEXT NOT NULL, event_type TEXT NOT NULL, stream_id TEXT, category TEXT)").run();await env.DB.prepare("DELETE FROM twitch_lifecycle_events").run();return {ok:true,deleted:true};}catch{return bad('private_storage_unavailable');}
}
