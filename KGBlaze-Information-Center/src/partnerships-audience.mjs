// Private first-party aggregate audience collection. Never serialize credentials or publicize reports.
import {refreshYouTubeAnalyticsAccess,readYouTubeAudienceReport} from './partnerships-audience-preflight.mjs';
import {readStoredTwitchAudienceSnapshot} from './recognition-twitch-connection.mjs';
import {readAPISHGrowth,deleteAPISHGrowth} from './partnerships-apish.mjs';
const OWNER='UCRd_uwPjrsf6Z3CRXwNehEQ';
const DAY=86400000, HOUR=3600000, RETENTION=30*DAY;
const PROVIDERS=['youtube','twitch'];
const fail=reason=>({ok:false,reason});
const flags={youtube:'PARTNERSHIPS_YOUTUBE_ENABLED',twitch:'PARTNERSHIPS_TWITCH_ENABLED'};
const isoDay=n=>new Date(n).toISOString().slice(0,10);
const reasonOf=r=>typeof r?.reason==='string'&&/^[a-z0-9_]{1,80}$/.test(r.reason)?r.reason:'unavailable';
function enabled(env,p){return env[flags[p]]==='true';}
export async function readYouTubeAudience(env,{now=new Date(),fetchImpl=fetch}={}){
 if(env.YOUTUBE_CHANNEL_ID!==OWNER||!env.YOUTUBE_API_KEY)return fail('not_configured');
 const auth=await refreshYouTubeAnalyticsAccess({clientId:env.YOUTUBE_ANALYTICS_CLIENT_ID,clientSecret:env.YOUTUBE_ANALYTICS_CLIENT_SECRET,refreshToken:env.YOUTUBE_ANALYTICS_REFRESH_TOKEN,fetchImpl});
 if(!auth.ok)return fail('oauth_'+reasonOf(auth));
 // Data API subscriber count is rounded by Google; preserve as supplied.
 let channel;
 try{
  const u=new URL('https://www.googleapis.com/youtube/v3/channels');
  for(const [k,v] of Object.entries({part:'snippet,statistics',id:OWNER,key:env.YOUTUBE_API_KEY}))u.searchParams.set(k,v);
  const res=await fetchImpl(u.toString(),{redirect:'manual'});
  if(!res.ok)return fail('data_api_http_'+res.status);
  const d=await res.json();channel=d?.items?.length===1?d.items[0]:null;
 }catch{return fail('data_api_unavailable');}
 const created=channel?.snippet?.publishedAt, stats=channel?.statistics;
 if(channel?.id!==OWNER||!Number.isFinite(Date.parse(created))||!stats||typeof stats.hiddenSubscriberCount!=='boolean')return fail('invalid_channel_response');
 const subscribers=stats.hiddenSubscriberCount?null:(typeof stats.subscriberCount==='string'&&/^\d+$/.test(stats.subscriberCount)&&Number.isSafeInteger(Number(stats.subscriberCount))?Number(stats.subscriberCount):null);
 if(subscribers===null&&!stats.hiddenSubscriberCount)return fail('invalid_subscriber_count');
 // YouTube Analytics dates are Pacific-time days. Use yesterday in that calendar,
 // not UTC today; the API may still withhold recent days, so label as requested bounds.
 const dayParts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
 const parts=Object.fromEntries(dayParts.map(x=>[x.type,x.value]));
 const yesterday=Date.UTC(Number(parts.year),Number(parts.month)-1,Number(parts.day))-DAY;
 const endDate=isoDay(yesterday),startDate=isoDay(yesterday-364*DAY),lifetimeStart=isoDay(Date.parse(created));
 if(lifetimeStart>endDate)return fail('invalid_channel_dates');
 const annualStart=startDate<lifetimeStart?lifetimeStart:startDate;
 const query=(report,start)=>readYouTubeAudienceReport({accessToken:auth.accessToken,startDate:start,endDate,report,fetchImpl});
 const [annual,lifetime,country,demographics]=await Promise.all([query('totals',annualStart),query('totals',lifetimeStart),query('country',annualStart),query('demographics',annualStart)]);
 // Do not replace withheld/failed results with zero or last-period figures.
 const reports={annual,lifetime,country,demographics};
 const clean=Object.fromEntries(Object.entries(reports).map(([k,r])=>[k,r.ok?{ok:true,source:r.source,requestedStartDate:r.requestedStartDate,requestedEndDate:r.requestedEndDate,columns:r.columnHeaders.map(x=>x.name),rows:r.rows}:{ok:false,reason:reasonOf(r)}]));
 if(!annual.ok&&!lifetime.ok&&!country.ok&&!demographics.ok)return fail('reports_unavailable');
 return {ok:true,source:'youtube_analytics_api_and_data_api',observedAt:now.toISOString(),channelId:OWNER,subscribers,subscriberCountHidden:stats.hiddenSubscriberCount,subscriberCountRounded:true,reports:clean};
}
async function ensure(env){
 await env.DB.prepare("CREATE TABLE IF NOT EXISTS partnerships_audience_latest (provider TEXT PRIMARY KEY CHECK(provider IN ('youtube','twitch')), observed_ms INTEGER, attempted_ms INTEGER NOT NULL DEFAULT 0, payload_json TEXT, reason TEXT NOT NULL DEFAULT 'never_collected')").run();
}
async function purgeExpired(env,now){
 await env.DB.prepare("UPDATE partnerships_audience_latest SET payload_json=NULL,observed_ms=NULL WHERE observed_ms<=?").bind(now-RETENTION).run();
}
function cleanTwitch(r){
 return r.ok?{ok:true,source:'twitch_helix',observedAt:r.observedAt,followers:r.followers,live:r.live,stream:r.stream?{startedAt:r.stream.startedAt,viewerCount:r.stream.viewerCount}:null}:fail(reasonOf(r));
}
export async function syncPartnershipsAudience(env,{now=new Date(),fetchImpl=fetch,manual=false}={}){
 if(!env.DB||!Number.isFinite(now.getTime()))return fail('not_configured');
 if(!PROVIDERS.some(p=>enabled(env,p)))return fail('disabled');
 const time=now.getTime(),utcDay=Math.floor((time-9*HOUR)/DAY)*DAY+9*HOUR;
 try{
  await ensure(env);await purgeExpired(env,time);
  const outcome={};
  // Isolate provider failures. Atomic claim avoids overlapping scheduled/manual calls.
  for(const p of PROVIDERS){
   if(!enabled(env,p)){outcome[p]='disabled';continue;}
   await env.DB.prepare("INSERT OR IGNORE INTO partnerships_audience_latest(provider) VALUES (?)").bind(p).run();
   const row=await env.DB.prepare("SELECT observed_ms,attempted_ms,reason FROM partnerships_audience_latest WHERE provider=?").bind(p).first();
   if(!manual&&row?.observed_ms>=utcDay&&row.reason==='ok'){outcome[p]='already_collected';continue;}
   const cooldown=manual?60_000:HOUR;
   const claim=await env.DB.prepare("UPDATE partnerships_audience_latest SET attempted_ms=?,reason='collecting' WHERE provider=? AND attempted_ms<=?").bind(time,p,time-cooldown).run();
   if(claim.meta?.changes!==1){outcome[p]='cooldown';continue;}
   let result;
   try{result=p==='youtube'?await readYouTubeAudience(env,{now,fetchImpl}):cleanTwitch(await readStoredTwitchAudienceSnapshot(env,{now,fetchImpl}));}catch{result=fail('provider_unavailable');}
   if(result.ok){
    const complete=p!=='youtube'||Object.values(result.reports).every(r=>r.ok);
    const status=complete?'ok':'partial_reports';
    const payload=JSON.stringify(result);
    if(payload.length>100000){result=fail('payload_too_large');}
    else{
     await env.DB.prepare("UPDATE partnerships_audience_latest SET observed_ms=?,payload_json=?,reason=? WHERE provider=? AND attempted_ms=?").bind(time,payload,status,p,time).run();
     outcome[p]=status;continue;
    }
   }
   const reason=reasonOf(result);
   // Revoked/invalid authorization is not a reason to retain prior private data.
   const clear=/^(oauth_http_(400|401|403)|http_(401|403)|wrong_owner_or_client|owner_mismatch|connection_missing)$/.test(reason);
   await env.DB.prepare("UPDATE partnerships_audience_latest SET reason=?,payload_json=CASE WHEN ? THEN NULL ELSE payload_json END,observed_ms=CASE WHEN ? THEN NULL ELSE observed_ms END WHERE provider=? AND attempted_ms=?").bind(reason,clear?1:0,clear?1:0,p,time).run();
   outcome[p]=reason;
  }
  return {ok:true,outcome};
 }catch{return fail('private_storage_unavailable');}
}
export async function readPartnershipsAudience(env,{now=new Date()}={}){
 if(!env.DB)return fail('not_configured');
 try{
  // GET is read-only; no table creation, provider requests or storage writes.
  const r=await env.DB.prepare("SELECT provider,observed_ms,attempted_ms,payload_json,reason FROM partnerships_audience_latest").all();
  const providers={};
  for(const p of PROVIDERS){
   const row=r.results?.find(x=>x.provider===p);
   const fresh=Number.isFinite(row?.observed_ms)&&row.observed_ms>now.getTime()-RETENTION;
   providers[p]={enabled:enabled(env,p),status:row?.reason||'never_collected',lastAttemptAt:row?.attempted_ms?new Date(row.attempted_ms).toISOString():null,observedAt:fresh?new Date(row.observed_ms).toISOString():null,snapshot:fresh&&row.payload_json?JSON.parse(row.payload_json):null};
  }
  return {ok:true,private:true,providers,...(env.PARTNERSHIPS_APISH_ENABLED==='true'?{supplementary:{twitchGrowth:await readAPISHGrowth(env,{now})}}:{})};
 }catch{return fail('private_storage_unavailable_or_not_initialized');}
}
export async function deletePartnershipsAudience(env){
 if(!env.DB)return fail('not_configured');
 try{await ensure(env);await env.DB.prepare("DELETE FROM partnerships_audience_latest").run();await deleteAPISHGrowth(env);return {ok:true,deleted:true};}catch{return fail('private_storage_unavailable');}
}
