import {currentMonday,addDays,TZ} from './core.mjs';
import {songs} from './music-catalog.mjs';
import {releaseArtwork} from './music-artwork.mjs';
export const EXTENSION_PATHS=new Set(['/extensions/terminal/v1/agenda','/extensions/terminal/v1/catalog']);
const origins=new Set(['https://vyqbg6furb7yhf8ok7hg942yf00scg.ext-twitch.tv','https://localhost:8080']);
const zoneFormatter=new Intl.DateTimeFormat('en-US',{timeZone:TZ,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
function zoneFields(timestamp){return Object.fromEntries(zoneFormatter.formatToParts(new Date(timestamp)).filter(p=>p.type!=='literal').map(p=>[p.type,Number(p.value)]));}
function foreignToUTC(y,m,d,h,minute,second,tz){let estimate=Date.UTC(y,m-1,d,h,minute,second);let f=new Intl.DateTimeFormat('en-US',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});for(let i=0;i<4;i++){const v=Object.fromEntries(f.formatToParts(new Date(estimate)).filter(p=>p.type!=='literal').map(p=>[p.type,Number(p.value)]));const delta=Date.UTC(y,m-1,d,h,minute,second)-Date.UTC(v.year,v.month-1,v.day,v.hour,v.minute,v.second);estimate+=delta;if(!delta)break;}return estimate;}

export function resolveExtensionStatus(e,publicState,now=Date.now()){
const TWITCH_RESTART_GRACE_MS=15*60*1000;
function verifiedItem(s){
 if(!s||s.verified!==true||!s.checkedAt)return false;
 const checked=Date.parse(s.checkedAt);
 return Number.isFinite(checked)&&checked<=now+60000&&
   (s.status==='completed'&&s.matchConfirmed===true||now-checked<=15*60000);
}
function youtubeFinal(s){return verifiedItem(s)&&s.matchConfirmed===true&&s.status==='completed'&&s.lifeCycleStatus==='complete';}
function youtubeRoom(s){return !!s&&s.matchConfirmed===true&&s.status!=='missing'&&
 (!!s.videoId||!!s.videoUrl||!!s.url||['live','upcoming','completed'].includes(s.status));}
function twitchFinal(s){if(!verifiedItem(s)||s.matchConfirmed!==true||s.status!=='completed')return false;
 const t=Date.parse(s.endedAt||s.actualEndTime||'');return Number.isFinite(t)&&now-t>=TWITCH_RESTART_GRACE_MS;}
function scheduledAtMs(e){if(!/^\d{4}-\d\d-\d\d$/.test(e.day||'')||!/^\d\d:\d\d$/.test(e.time||''))return NaN;const [y,m,d]=e.day.split('-').map(Number),[h,mi]=e.time.split(':').map(Number);return foreignToUTC(y,m,d,h,mi,0,TZ);}
function slotShifted(e,video){if(!video?.scheduledAt||!e.time)return false;const p=zoneFields(video.scheduledAt);const d=`${p.year}-${String(p.month).padStart(2,'0')}-${String(p.day).padStart(2,'0')}`;const h=`${String(p.hour).padStart(2,'0')}:${String(p.minute).padStart(2,'0')}`;return d!==e.day||h!==e.time;}
// State priority: CANCELADO manual always wins. A dual-platform event uses YT as live authority.
function resolveDisplayStatus(e){
 const original=e.status||'A TIEMPO';
 if(['CANCELADO','DESCANSO','ESCALA','HIATUS'].includes(original))return original;
 const source=publicState.sync?.[e.id]||{},p=e.platforms||[];
 const hasYT=p.includes('yt'),hasTW=p.includes('tw');
 const yt=verifiedItem(source.youtube)&&source.youtube.matchConfirmed===true?source.youtube:null;
 const tw=verifiedItem(source.twitch)&&source.twitch.matchConfirmed===true?source.twitch:null;
 if(hasYT&&youtubeRoom(source.youtube)){
  if(yt?.status==='live')return 'EN VIVO';
  if(youtubeFinal(yt))return 'DESPEGÓ';
  if(yt&&slotShifted(e,yt))return 'REPROGRAMADO';
  if(original==='POR CONFIRMAR'&&yt?.status==='upcoming')return 'A TIEMPO';
  return original; // Sala de YouTube reconocida: un corte no activa Twitch ni DESPEGÓ.
 }
 if(hasTW){
  if(tw?.status==='live')return 'EN VIVO';
  if(tw?.status==='completed')return twitchFinal(tw)?'DESPEGÓ':'EN VIVO';
  if(original==='POR CONFIRMAR'&&tw?.status==='upcoming')return 'A TIEMPO';
 }
 if(hasYT&&verifiedItem(source.youtube)&&source.youtube.scanComplete===true&&
    source.youtube.status==='missing'&&now>=scheduledAtMs(e))return 'REPROGRAMADO';
 return original;
}

return resolveDisplayStatus(e);
}
const trim=(s,n)=>typeof s==='string'?s.slice(0,n):'';
const sort=(a,b)=>a.day.localeCompare(b.day)||(a.time||'99:99').localeCompare(b.time||'99:99')||a.title.localeCompare(b.title);
export function extensionAgenda(agenda,now=new Date()){
 const first=currentMonday(now),weeks=[];
 for(let i=0;i<5;i++){
  const week=addDays(first,i*7),last=addDays(week,6);
  let events=(agenda.events||[]).filter(e=>e.day>=week&&e.day<=last);
  const cleared=agenda.clearedWeeks?.[week];
  if(cleared&&typeof cleared==='object'&&!Array.isArray(cleared)){
   const hidden=new Set(Array.isArray(cleared.hiddenManualIds)?cleared.hiddenManualIds:[]);
   events=events.filter(e=>e.origin==='manual'&&!hidden.has(e.id));
  }else if(agenda.hiatusWeeks?.[week]){
   events=events.filter(e=>e.origin==='manual');const occupied=new Set(events.map(e=>e.day));
   for(let n=0;n<7;n++){const day=addDays(week,n);if(!occupied.has(day))events.push({id:'hiatus:'+day,day,title:'',status:'HIATUS',platforms:[]});}
  }
  weeks.push({week,events:events.map(e=>({id:trim(e.id,180),day:e.day,time:trim(e.time,5),title:trim(e.title,150),extra:trim(e.extra,300),category:trim(e.category,200),platforms:(e.platforms||[]).filter(p=>['yt','tw','ig','dc'].includes(p)).slice(0,3),status:resolveExtensionStatus(e,agenda,now.getTime())})).sort(sort)});
 }
 return {schema:'kgblaze-extension-agenda-v1',timezone:TZ,publishedAt:agenda.publishedAt||null,revision:agenda.revision,generatedAt:now.toISOString(),weeks};
}
export function extensionCatalog(){
 const items=songs.filter(s=>s.public!==false).map(s=>{
  const versions=(s.versions||[]).filter(v=>v.public!==false&&v.availability!=='pending'&&typeof v.date==='string').map(v=>({id:trim(v.id,80),date:v.date,langs:(v.langs||[]).filter(x=>typeof x==='string'),label:Array.isArray(v.label)?v.label.slice(0,3):[]}));
  const art=releaseArtwork[s.slug];const candidate=art?.image;const artwork=typeof candidate==='string'&&/^\/music-artwork\/[a-z0-9-]+\.webp$/.test(candidate)?candidate:null;
  return {slug:s.slug,title:s.title,romanized:s.romanized||null,localizedTitle:s.localizedTitle||null,artist:s.artist||'',series:s.series||'',artwork,versions};
 }).filter(s=>s.versions.length);
 return {schema:'kgblaze-extension-catalog-v1',items};
}
export function extensionResponse(req,body,status=200){
 const origin=req.headers.get('Origin');
 const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Vary':'Origin','X-Robots-Tag':'noindex, nofollow'};
 if(origin&&origins.has(origin))headers['Access-Control-Allow-Origin']=origin;
 return new Response(req.method==='HEAD'?null:JSON.stringify(body),{status,headers});
}
