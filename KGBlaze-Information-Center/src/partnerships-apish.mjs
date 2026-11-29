// Private, single-channel third-party growth data. Never store raw responses or credentials.
const OWNER='70386764',LOGIN='blazeleiton',DAY=86400000,TTL=35*DAY;
const PERIODS=['1d','3d','7d','14d','30d','60d','90d','180d','365d','ytd'];
const enabled=env=>env.PARTNERSHIPS_APISH_ENABLED==='true';
const fail=reason=>({ok:false,reason});
const count=n=>Number.isSafeInteger(n)&&n>=0;
const date=s=>typeof s==='string'&&Number.isFinite(Date.parse(s));
const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&date(s)&&new Date(s).toISOString().slice(0,10)===s;
const configured=env=>enabled(env)&&typeof env.APISH_API_KEY==='string'&&!!env.APISH_API_KEY&&env.TWITCH_RECOGNITION_BROADCASTER_ID===OWNER;
async function ensure(db){
 await db.prepare("CREATE TABLE IF NOT EXISTS partnerships_apish_latest (slot INTEGER PRIMARY KEY CHECK(slot=1), attempted_ms INTEGER NOT NULL DEFAULT 0, observed_ms INTEGER, payload_json TEXT, reason TEXT NOT NULL DEFAULT 'never_collected')").run();
}
export async function fetchAPISHGrowth(env,{now=new Date(),fetchImpl=fetch}={}){
 if(!configured(env)||!Number.isFinite(+now))return fail('disabled_or_not_configured');
 let d;
 try{
  const u=new URL('https://api.api.sh/socialblade/v1/twitch/user');u.searchParams.set('username',LOGIN);u.searchParams.set('raw','0');
  const r=await fetchImpl(u.toString(),{headers:{'x-api-key':env.APISH_API_KEY,Accept:'application/json'},redirect:'manual'});
  if(!r.ok)return fail('http_'+r.status);
  d=await r.json();
 }catch{return fail('request_failed');}
 if(d?.platform!=='twitch'||d.id!==OWNER||typeof d.username!=='string'||d.username.toLowerCase()!==LOGIN||d.stats_hidden!==false||!count(d.followers))return fail('invalid_owner_or_response');
 if(!date(d.gains?.updated_at)||Date.parse(d.gains.updated_at)>+now+DAY||!date(d.fetched_at)||Date.parse(d.fetched_at)>+now+DAY||Date.parse(d.fetched_at)<+now-TTL)return fail('invalid_source_dates');
 const gains={};for(const p of PERIODS){const n=d.gains.followers?.[p];if(n!==undefined&&n!==null){if(!Number.isSafeInteger(n))return fail('invalid_gains');gains[p]=n;}}
 if(!Object.keys(gains).length||!Array.isArray(d.history)||!d.history.length||d.history.length>30)return fail('invalid_history');
 const seen=new Set(),history=[];
 for(const h of d.history){if(!day(h?.date)||seen.has(h.date)||!count(h.followers)||Date.parse(h.date)>+now+DAY||Date.parse(h.date)<+now-65*DAY)return fail('invalid_history');seen.add(h.date);history.push({date:h.date,followers:h.followers});}
 history.sort((a,b)=>a.date.localeCompare(b.date));
 return {ok:true,source:'apish_socialblade',sourceUrl:'https://socialblade.com/twitch/user/blazeleiton',observedAt:now.toISOString(),fetchedAt:d.fetched_at,gainsUpdatedAt:d.gains.updated_at,followers:d.followers,gains,history};
}
export async function syncAPISHGrowth(env,{now=new Date(),fetchImpl=fetch}={}){
 if(!enabled(env))return 'disabled';
 if(!env.DB||!configured(env)||!Number.isFinite(+now))return 'not_configured';
 const time=+now,boundary=Math.floor(time/DAY)*DAY;
 try{
  await ensure(env.DB);
  await env.DB.prepare("UPDATE partnerships_apish_latest SET payload_json=NULL,observed_ms=NULL WHERE observed_ms<=?").bind(time-TTL).run();
  await env.DB.prepare("INSERT OR IGNORE INTO partnerships_apish_latest(slot) VALUES (1)").run();
  // Claim before request, even on failure. Manual and scheduled calls share one UTC-day budget.
  const claim=await env.DB.prepare("UPDATE partnerships_apish_latest SET attempted_ms=?,reason='collecting' WHERE slot=1 AND attempted_ms<?").bind(time,boundary).run();
  if(claim.meta?.changes!==1)return 'already_attempted';
  const r=await fetchAPISHGrowth(env,{now,fetchImpl});
  if(r.ok){await env.DB.prepare("UPDATE partnerships_apish_latest SET observed_ms=?,payload_json=?,reason='ok' WHERE slot=1 AND attempted_ms=?").bind(time,JSON.stringify(r),time).run();return 'ok';}
  const reason=/^[a-z0-9_]{1,80}$/.test(r.reason)?r.reason:'unavailable';
  await env.DB.prepare("UPDATE partnerships_apish_latest SET reason=? WHERE slot=1 AND attempted_ms=?").bind(reason,time).run();
  return reason;
 }catch{return 'private_storage_unavailable';}
}
export async function readAPISHGrowth(env,{now=new Date()}={}){
 const result={enabled:enabled(env),cadence:'daily',status:'never_collected',lastAttemptAt:null,observedAt:null,snapshot:null};
 if(!env.DB||!Number.isFinite(+now))return {...result,status:'not_configured'};
 try{
  const row=await env.DB.prepare("SELECT attempted_ms,observed_ms,payload_json,reason FROM partnerships_apish_latest WHERE slot=1").first();
  if(!row)return result;
  const fresh=enabled(env)&&Number.isFinite(row.observed_ms)&&row.observed_ms>+now-TTL&&row.observed_ms<=+now;
  return {...result,status:row.reason,lastAttemptAt:row.attempted_ms?new Date(row.attempted_ms).toISOString():null,observedAt:fresh?new Date(row.observed_ms).toISOString():null,snapshot:fresh&&row.payload_json?JSON.parse(row.payload_json):null};
 }catch{return result;}
}
export async function deleteAPISHGrowth(env){
 await ensure(env.DB);
 // Erase collected data without resetting the day's credit claim.
 await env.DB.prepare("UPDATE partnerships_apish_latest SET observed_ms=NULL,payload_json=NULL,reason='deleted' WHERE slot=1").run();
}
