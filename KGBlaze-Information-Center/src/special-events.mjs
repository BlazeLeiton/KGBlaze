// KGBlaze Special Events v1 — server-owned, bounded, declarative campaigns.
export const SCHEMA='kgblaze-special-event-v1';
export const TARGETS=Object.freeze({international:'2026-12-18T05:00:00Z',mexico:'2026-12-16T05:00:00Z'});
export const THEMES=Object.freeze({
 'latverian-imperial':Object.freeze({deep:'#08110D',base:'#2D4637',patina:'#696E28',metal:'#8D807A',energy:'#5AD28C',accent:'#FFDC8C',secondary:'#DCFAE6',primary:'#F2F2F0'})
});
export const PADOOMSDAY=Object.freeze({
 id:'padoomsday-2026',enabled:true,theme:'latverian-imperial',
 startsAt:'2026-12-06T00:00:00Z',targetAt:TARGETS.international,endsAt:TARGETS.international,
 surfaces:Object.freeze(['home','header','twitch-notice']),
 message:Object.freeze({es:'Padoomsday ya viene.',en:'Padoomsday Is coming.',ja:'パドゥームズデイが迫る。'}),
 homeMessage:Object.freeze({es:'Padoomsday ya viene',en:'Padoomsday Is coming',ja:'パドゥームズデイが迫る'}),
 cta:Object.freeze({es:'Ver más',en:'Learn more',ja:'詳しく見る'}),href:'/',audio:'/assets/special-events/doomsday-clock.mp3',audioLoopSeconds:2
});
export const SPECIAL_EVENT_PATH='/extensions/terminal/v1/special-event';
const locales=['es','en','ja'];
const kinds=['home','header','twitch-notice'];
const exactUtc=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().replace('.000Z','Z')===s;
const translations=(o,max)=>o&&locales.every(l=>typeof o[l]==='string'&&o[l].length>0&&o[l].length<=max);
const safePath=p=>typeof p==='string'&&/^\/(?!\/)[a-zA-Z0-9/_-]*(?:\?[a-zA-Z0-9_=&%-]+)?$/.test(p);
const safeAudio=p=>p===null||(typeof p==='string'&&/^\/assets\/special-events\/[a-z0-9_-]+\.(mp3|ogg|m4a)$/.test(p));
export function validateCampaign(c){
 if(!c||!/^[-a-z0-9]{1,64}$/.test(c.id||'')||typeof c.enabled!=='boolean'||!Object.hasOwn(THEMES,c.theme)||!exactUtc(c.startsAt)||!exactUtc(c.targetAt)||!exactUtc(c.endsAt)||Date.parse(c.startsAt)>=Date.parse(c.targetAt)||Date.parse(c.targetAt)!==Date.parse(c.endsAt)||!Array.isArray(c.surfaces)||!c.surfaces.length||!c.surfaces.every(s=>kinds.includes(s))||new Set(c.surfaces).size!==c.surfaces.length||!translations(c.message,120)||(c.homeMessage!=null&&!translations(c.homeMessage,120))||!translations(c.cta,40)||!safePath(c.href)||!safeAudio(c.audio)||(c.audioLoopSeconds!=null&&(!Number.isFinite(c.audioLoopSeconds)||c.audioLoopSeconds<.1||c.audioLoopSeconds>600)))return null;
 return {id:c.id,enabled:c.enabled,theme:c.theme,startsAt:c.startsAt,targetAt:c.targetAt,endsAt:c.endsAt,surfaces:[...c.surfaces],message:Object.fromEntries(locales.map(l=>[l,c.message[l]])),homeMessage:c.homeMessage?Object.fromEntries(locales.map(l=>[l,c.homeMessage[l]])):null,cta:Object.fromEntries(locales.map(l=>[l,c.cta[l]])),href:c.href,audio:c.audio,audioLoopSeconds:c.audioLoopSeconds??null};
}
export function surfaceFor(path,{portal=true,embed=false,capture=false}={}){
 if(!portal||embed||capture||typeof path!=='string')return null;
 if(path==='/'||path==='/index.html')return 'home';
 if(/^\/about\/?$|^\/about\/timeline\/?$|^\/music(?:\/songs(?:\/[a-z0-9-]+)?)?\/?$|^\/departures\/?$/.test(path))return 'header';
 return null;
}
export function campaignSnapshot(config=PADOOMSDAY,{surface,now=Date.now()}={}){
 const c=validateCampaign(config), timestamp=Number(now);
 if(!Number.isFinite(timestamp))throw new TypeError('Invalid clock');
 const base={schema:SCHEMA,generatedAt:new Date(timestamp).toISOString(),campaign:null};
 if(!c||!c.enabled||!c.surfaces.includes(surface)||timestamp<Date.parse(c.startsAt)||timestamp>=Date.parse(c.endsAt))return base;
 const {id,theme,startsAt,targetAt,endsAt,message,cta,href}=c;
 base.campaign={id,theme,startsAt,targetAt,endsAt,phase:'countdown',message,cta,href};
 if(surface==='home'){base.campaign.audio=c.audio;base.campaign.audioLoopSeconds=c.audio?c.audioLoopSeconds:null;if(c.homeMessage)base.campaign.message=c.homeMessage;}
 return base;
}
// Calendar months measured backwards from target UTC, including short months.
export function countdownParts(target,now=Date.now()){
 target=typeof target==='string'?Date.parse(target):Number(target);now=Number(now);
 if(!Number.isFinite(target)||!Number.isFinite(now))throw new TypeError('Invalid countdown timestamp');
 if(now>=target)return [0,0,0,0,0];
 function monthsBefore(n){const d=new Date(target),day=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()-n);const end=new Date(d);end.setUTCMonth(end.getUTCMonth()+1,0);d.setUTCDate(Math.min(day,end.getUTCDate()));return +d;}
 const a=new Date(now),b=new Date(target);let months=Math.max(0,(b.getUTCFullYear()-a.getUTCFullYear())*12+b.getUTCMonth()-a.getUTCMonth());
 while(months>0&&monthsBefore(months)<now)months--;
 const total=Math.ceil((monthsBefore(months)-now)/1000);
 return [months,Math.floor(total/86400),Math.floor(total/3600)%24,Math.floor(total/60)%60,total%60];
}
export function specialEventResponse(request,config=PADOOMSDAY,now=Date.now()){
 const url=new URL(request.url),origin=request.headers.get('Origin');
 const allowed=new Set(['https://vyqbg6furb7yhf8ok7hg942yf00scg.ext-twitch.tv','https://localhost:8080']);
 const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow','Vary':'Origin'};
 if(allowed.has(origin))headers['Access-Control-Allow-Origin']=origin;
 if(url.pathname!==SPECIAL_EVENT_PATH)return new Response(null,{status:404,headers});
 if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405,headers:{...headers,Allow:'GET, HEAD'}});
 return new Response(request.method==='HEAD'?null:JSON.stringify(campaignSnapshot(config,{surface:'twitch-notice',now})),{headers});
}
