// Staged public-channel lifecycle EventSub. No subscriber or viewer identities.
import {twitchToken} from './active-broadcasts.mjs';
export const TWITCH_LIFECYCLE_CALLBACK='https://kgblaze.dpdns.org/api/twitch/eventsub';
const OWNER='70386764',VERSIONS={'stream.online':'1','stream.offline':'1','channel.update':'2'},MAX_AGE=600000;
const ready=e=>e.TWITCH_LIFECYCLE_EVENTSUB_ENABLED==='true'&&e.TWITCH_RECOGNITION_BROADCASTER_ID===OWNER&&e.DB?.prepare&&typeof e.TWITCH_EVENTSUB_SECRET==='string'&&/^[\x20-\x7e]{10,100}$/.test(e.TWITCH_EVENTSUB_SECRET);
const bad=reason=>({ok:false,reason});
const response=(status,body=null)=>new Response(body,{status,headers:{'Cache-Control':'no-store','Content-Type':'text/plain; charset=utf-8'}});
const enc=new TextEncoder();
export async function handleTwitchLifecycleWebhook(req,env,{now=Date.now()}={}){
 if(!ready(env))return response(404);
 if(req.method!=='POST'||req.url!==TWITCH_LIFECYCLE_CALLBACK)return response(405);
 const h=req.headers,m=h.get('Twitch-Eventsub-Message-Id'),ts=h.get('Twitch-Eventsub-Message-Timestamp'),sig=h.get('Twitch-Eventsub-Message-Signature'),kind=h.get('Twitch-Eventsub-Message-Type'),type=h.get('Twitch-Eventsub-Subscription-Type'),version=h.get('Twitch-Eventsub-Subscription-Version');
 if(!/^[\x21-\x7e]{1,128}$/.test(m||'')||!Number.isFinite(Date.parse(ts))||Math.abs(now-Date.parse(ts))>MAX_AGE||!/^sha256=[a-f0-9]{64}$/.test(sig||'')||!Object.hasOwn(VERSIONS,type)||VERSIONS[type]!==version||!['notification','revocation','webhook_callback_verification'].includes(kind))return response(403);
 if(Number(h.get('content-length'))>65536)return response(413);
 let d;
 try{
  const raw=new Uint8Array(await req.arrayBuffer());if(!raw.length||raw.length>65536)return response(413);
  const prefix=enc.encode(m+ts),bytes=new Uint8Array(prefix.length+raw.length);bytes.set(prefix);bytes.set(raw,prefix.length);
  const key=await crypto.subtle.importKey('raw',enc.encode(env.TWITCH_EVENTSUB_SECRET),{name:'HMAC',hash:'SHA-256'},false,['verify']);
  const mac=Uint8Array.from(sig.slice(7).match(/../g),x=>parseInt(x,16));
  if(!await crypto.subtle.verify('HMAC',key,mac,bytes))return response(403);
  d=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw));
 }catch{return response(403)}
 const s=d?.subscription;
 if(s?.type!==type||s.version!==version||s.condition?.broadcaster_user_id!==OWNER||s.transport?.method!=='webhook'||s.transport.callback!==TWITCH_LIFECYCLE_CALLBACK)return response(403);
 if(kind==='webhook_callback_verification')return s.status==='webhook_callback_verification_pending'&&typeof d.challenge==='string'&&d.challenge.length>0&&d.challenge.length<=1024?response(200,d.challenge):response(403);
 if(kind==='notification'&&(s.status!=='enabled'||d?.event?.broadcaster_user_id!==OWNER))return response(403);
 if(kind==='revocation'&&s.status==='enabled')return response(403);
 try{
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS twitch_lifecycle_events (message_id TEXT PRIMARY KEY, observed_ms INTEGER NOT NULL, kind TEXT NOT NULL, event_type TEXT NOT NULL, stream_id TEXT, category TEXT)").run();
  const e=d.event||{};
  await env.DB.prepare("INSERT OR IGNORE INTO twitch_lifecycle_events(message_id,observed_ms,kind,event_type,stream_id,category) VALUES (?,?,?,?,?,?)").bind(m,Date.parse(ts),kind,type,kind==='notification'&&type==='stream.online'&&typeof e.id==='string'&&/^[0-9]{1,32}$/.test(e.id)?e.id:null,kind==='notification'&&type==='channel.update'&&typeof e.category_name==='string'?e.category_name.slice(0,100):null).run();
  await env.DB.prepare("DELETE FROM twitch_lifecycle_events WHERE observed_ms<?").bind(now-90*86400000).run();
  return response(204);
 }catch{return response(503)}
}
export async function manageTwitchLifecycle(env,{register=false,fetchImpl=fetch,now=Date.now()}={}){
 if(!ready(env)||!env.TWITCH_CLIENT_ID||!env.TWITCH_CLIENT_SECRET)return bad('disabled_or_secret_missing');
 // Never return upstream bodies, credentials, callback secrets or raw exception messages.
 // Separate authentication, network, HTTP, JSON and schema errors.
 let token;
 try{token=await twitchToken(env,fetchImpl,now);}catch{return bad('app_token_unavailable');}
 const headers={'Client-Id':env.TWITCH_CLIENT_ID,Authorization:'Bearer '+token,'Content-Type':'application/json',Accept:'application/json'},url='https://api.twitch.tv/helix/eventsub/subscriptions';
 let after=null,complete=false;const current=[];
 for(let i=0;i<10;i++){
  let r;try{r=await fetchImpl(url+(after?'?after='+encodeURIComponent(after):''),{headers,redirect:'manual'});}catch{return bad('eventsub_list_fetch_failed');}
  if(!r?.ok)return bad('eventsub_list_http_'+(Number.isInteger(r?.status)?r.status:'unknown'));
  let d;try{d=await r.json();}catch{return bad('eventsub_list_invalid_json');}
  if(!Array.isArray(d?.data))return bad('eventsub_list_invalid_schema');
  current.push(...d.data);const next=d.pagination?.cursor;
  if(!next){complete=true;break;}
  if(typeof next!=='string'||next===after)return bad('eventsub_list_invalid_cursor');
  after=next;
 }
 if(!complete)return bad('eventsub_list_incomplete');
 const states={};
 for(const [type,version] of Object.entries(VERSIONS)){
  const match=current.find(x=>x?.type===type&&x.version===version&&x.condition?.broadcaster_user_id===OWNER&&x.transport?.callback===TWITCH_LIFECYCLE_CALLBACK);
  if(match){states[type]=typeof match.status==='string'&&/^[a-z_]{1,64}$/.test(match.status)?match.status:'unknown';continue;}
  if(!register){states[type]='not_registered';continue;}
  try{
   const r=await fetchImpl(url,{method:'POST',headers,redirect:'manual',body:JSON.stringify({type,version,condition:{broadcaster_user_id:OWNER},transport:{method:'webhook',callback:TWITCH_LIFECYCLE_CALLBACK,secret:env.TWITCH_EVENTSUB_SECRET}})});
   states[type]=r?.ok?'registration_requested':'http_'+(Number.isInteger(r?.status)?r.status:'unknown');
  }catch{states[type]='registration_fetch_failed';}
 }
 return {ok:true,states};
}
