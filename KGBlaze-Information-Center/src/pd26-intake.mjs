// Padoomsday 2026. Scoped append-only, authenticated contribution intake.
import {TARGETS} from './special-events.mjs';
import {ACTIVE_BROADCASTS_KEY,twitchToken} from './active-broadcasts.mjs';
const ROOT='/events/padoomsday/',end=Date.parse(TARGETS.international),start=end-5*3600000;
class Fault extends Error{constructor(message,status=400){super(message);this.status=status}}
const check=(ok,message='Invalid event',status=400)=>{if(!ok)throw new Fault(message,status)};
const cleanStr=(s,n=100)=>typeof s==='string'&&s.length>0&&s.length<=n&&s.trim()===s&&!/[\x00-\x1f]/.test(s);
const own=(obj,key)=>!!obj&&Object.hasOwn(obj,key);
const units={"twitch":{"bit":true,"prime":true,"tier1":true,"tier2":true,"tier3":true},"youtube":{"azul":true,"cian":true,"aguamarina":true,"amarillo":true,"naranja":true,"magenta":true,"rojo":true,"Manjuu":true,"Meowficial":true,"Meowficial mamado":true,"Meowficial mamadísimo":true,"Relámpago Marquinhos":true,"Mr. Beast":true},"kofi":{"EUR":true}};
function normalize(provider,payload,externalId){
 const p=payload;check(p&&typeof p==='object');
 let actor=null,eventId,unit,at,qty=1;
 if(provider==='twitch'){
  const e=p.event,type=p.subscription?.type;check(e&&e.broadcaster_user_id==='70386764');
  eventId=externalId;at=Date.parse(p.timestamp);actor=e.is_anonymous?null:e.user_id;
  if(type==='channel.cheer'){unit='bit';qty=e.bits}
  else if(type==='channel.subscribe'&&!e.is_gift){unit=({'1000':'tier1','2000':'tier2','3000':'tier3'})[e.tier]}
  else if(type==='channel.subscription.gift'){
   unit=({'1000':'tier1','2000':'tier2','3000':'tier3'})[e.tier];qty=e.total;
  }else check(false,'Evento sin crédito o duplicado del regalo');
 }else if(provider==='youtube'){
  const e=p.snippet;check(e);eventId=p.id;actor=e.authorChannelId;at=Date.parse(e.publishedAt);
  if(e.type==='superChatEvent'||e.type==='superStickerEvent'){
   const tier=(e.superChatDetails||e.superStickerDetails)?.tier;
   unit=['azul','cian','aguamarina','amarillo','naranja','magenta','rojo'][tier-1];
  }else if(e.type==='newSponsorEvent'&&!e.newSponsorDetails?.isUpgrade)unit=e.newSponsorDetails?.memberLevelName;
  else if(e.type==='membershipGiftingEvent'){
   unit=e.membershipGiftingDetails?.giftMembershipsLevelName;qty=e.membershipGiftingDetails?.giftMembershipsCount;
  }else check(false,'Evento no acreditable');
 }else if(provider==='kofi'){
  check(['Donation','Tip'].includes(p.type)&&p.currency==='EUR'&&/^[1-9]\d*(?:\.00?)?$/.test(p.amount),'Verificar manualmente la moneda o cantidad');
  eventId=p.kofi_transaction_id;unit='EUR';qty=Number(p.amount);at=Date.parse(p.timestamp);
 }else check(false);
 check(own(units[provider],unit)&&Number.isSafeInteger(qty)&&qty>0,'Equivalencia sin confirmar');
 check(at>=start&&at<end,'Fuera de emisión');
 return {provider,eventId,unit,qty,actor:actor||null,at};
}

const owner='70386764',channel='UCRd_uwPjrsf6Z3CRXwNehEQ';
const subs=['channel.cheer','channel.subscribe','channel.subscription.gift'];
const callback='https://kgblaze.dpdns.org'+ROOT+'api/connect/twitch';
const utf=x=>new TextEncoder().encode(x);
const answer=(status,data=null)=>new Response(data,{status,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export const configured=e=>e.PD26_SUPPORT==='true';
export const twitchOK=e=>e.TWITCH_RECOGNITION_BROADCASTER_ID===owner&&/^[\x20-\x7e]{10,100}$/.test(e.TWITCH_EVENTSUB_SECRET||'');
export const koOK=e=>typeof e.PD26_KOFI_TOKEN==='string'&&e.PD26_KOFI_TOKEN.length>=12;
export const ytOK=e=>e.YOUTUBE_CHANNEL_ID===channel&&!!e.YOUTUBE_API_KEY;
const request=async(url,config)=>{
 const ab=new AbortController(),timer=setTimeout(()=>ab.abort(),8500);
 try{return await fetch(String(url),{...config,signal:ab.signal,redirect:'manual'})}
 finally{clearTimeout(timer)}
};
export const sql=(db,q,...args)=>db.prepare(q).bind(...args);
export const rows=async(db,q,...a)=>(await sql(db,q,...a).all()).results;
async function mark(db,p,msg){
 await sql(db,"INSERT INTO pd26_sync(provider,updated,detail) VALUES(?,?,?) ON CONFLICT(provider) DO UPDATE SET detail=excluded.detail,updated=excluded.updated",p,Date.now(),msg).run();
}
function prepare(provider,p,id,at,kind){
 if(!cleanStr(id,160)||!Number.isSafeInteger(at)||at<start||at>=end)return null;
 if(provider==='twitch'&&kind==='channel.subscribe'&&p.event.is_gift)return null;
 if(provider==='youtube'&&!['membershipGiftingEvent','newSponsorEvent','superChatEvent','superStickerEvent'].includes(kind))return null;
 let note=null,actor=null,unit=null,qty=null;
 try{
  const x=normalize(provider,p,id);unit=x.unit;qty=x.qty;
  if(cleanStr(x.actor,100))actor=x.actor;
  if(['channel.subscription.gift','membershipGiftingEvent','superStickerEvent'].includes(kind))note='Confirma el lote o sticker';
  if(provider==='kofi'&&p.is_subscription_payment)note='Pago recurrente por confirmar';
  if(kind==='superChatEvent'&&p.snippet.superChatDetails?.currency!=='MXN')note='Confirma el nivel internacional';
 }catch{
  note='Equivalencia o formato por confirmar';
  if(provider==='kofi'&&/^\d{1,8}(\.\d{1,2})?$/.test(p.amount)&&/^[A-Z]{3}$/.test(p.currency))note+=' · '+p.amount+' '+p.currency;
 }
 return {provider,id,kind,at,actor,unit,qty,note};
}
async function stage(db,batch){
 const actions=batch.filter(Boolean).map(x=>sql(db,"INSERT OR IGNORE INTO pd26_inbox(provider,event_id,kind,at,actor,unit,qty,note,received,status) VALUES(?,?,?,?,?,?,?,?,?,'pending')",x.provider,x.id,String(x.kind).slice(0,60),x.at,x.actor,x.unit,x.qty,x.note,Date.now()));
 for(let i=0;i<actions.length;i+=35)await db.batch(actions.slice(i,i+35));
}
async function rawBody(req){
 check(Number(req.headers.get('content-length')||0)<=65536&&req.body,'Tamaño inválido',413);
 const out=new Uint8Array(65536);let n=0;
 for await(const part of req.body){check(n+part.length<=65536,'Evento demasiado grande',413);out.set(part,n);n+=part.length}
 return out.subarray(0,n);
}
async function macKey(secret){
 return crypto.subtle.importKey('raw',utf(secret),{name:'HMAC',hash:'SHA-256'},false,['verify','sign']);
}
export async function incoming(req,env,provider){
 if(!configured(env)||req.method!=='POST'||!env.DB)return answer(404);
 if(provider==='twitch'&&Date.now()>end+900000)return answer(410);
 const db=env.DB;
 let row;
 try{
  const decoder=new TextDecoder('utf-8',{fatal:true}),raw=await rawBody(req);
  if(provider==='twitch'){
   if(!twitchOK(env)||req.url!==callback)return answer(404);
   const read=k=>req.headers.get('Twitch-Eventsub-'+k)||'';
   const id=read('Message-Id'),time=read('Message-Timestamp'),sig=read('Message-Signature'),type=read('Subscription-Type'),kind=read('Message-Type');
   if(!cleanStr(id,128)||!/^sha256=[a-f0-9]{64}$/.test(sig)||!subs.includes(type)||!Number.isFinite(Date.parse(time))||Math.abs(Date.now()-Date.parse(time))>600000)return answer(403);
   const prefix=utf(id+time),all=new Uint8Array(prefix.length+raw.length);
   all.set(prefix);all.set(raw,prefix.length);
   const mac=Uint8Array.from(sig.slice(7).match(/../g),x=>parseInt(x,16));
   if(!await crypto.subtle.verify('HMAC',await macKey(env.TWITCH_EVENTSUB_SECRET),mac,all))return answer(403);
   const d=JSON.parse(decoder.decode(raw)),sub=d.subscription;
   if(sub?.condition?.broadcaster_user_id!==owner||sub.type!==type||sub.version!=='1'||read('Subscription-Version')!=='1'||sub.transport?.callback!==callback||sub.transport?.method!=='webhook')return answer(403);
   if(kind==='webhook_callback_verification')return sub.status==='webhook_callback_verification_pending'&&cleanStr(d.challenge,1024)?answer(200,d.challenge):answer(403);
   if(kind==='revocation'){await ensureSchema(db);await mark(db,'twitch','Revocación · '+type);return answer(204)}
   if(kind!=='notification'||sub.status!=='enabled'||d.event?.broadcaster_user_id!==owner)return answer(403);
   row=prepare('twitch',{...d,timestamp:time},id,Date.parse(time),type);
  }else if(provider==='kofi'){
   if(!koOK(env))return answer(404);
   if(req.headers.get('content-type')?.split(';')[0]!=='application/x-www-form-urlencoded')return answer(415);
   const d=JSON.parse(new URLSearchParams(decoder.decode(raw)).get('data'));
   if(!cleanStr(d?.verification_token,512))return answer(403);
   const k=await macKey(env.PD26_KOFI_TOKEN),tag=await crypto.subtle.sign('HMAC',k,utf(env.PD26_KOFI_TOKEN));
   if(!await crypto.subtle.verify('HMAC',k,tag,utf(d.verification_token)))return answer(403);
   if(!cleanStr(d.kofi_transaction_id,160)||!Number.isFinite(Date.parse(d.timestamp)))return answer(400);
   if(Date.now()>end+900000)return answer(200);
   row=prepare('kofi',d,d.kofi_transaction_id,Date.parse(d.timestamp),d.type);
  }else return answer(404);
 }catch{return answer(400)}
 try{await ensureSchema(db)}catch{return answer(503)}
 if(!row){try{await mark(db,provider==='twitch'?'twitch-delivery':'kofi','Entrega autenticada')}catch{}}
 if(row){
  try{await stage(db,[row])}catch{return answer(503)}
  // Already durable. Never ask for a duplicate charge when automatic credit is delayed.
  try{await mark(db,provider==='twitch'?'twitch-delivery':'kofi','Entrega autenticada')}catch{}
 }
 return answer(provider==='twitch'?204:200);
}
export async function twitchSetup(env,register){
 await ensureSchema(env.DB);
 check(configured(env)&&twitchOK(env)&&env.TWITCH_CLIENT_ID&&env.TWITCH_CLIENT_SECRET,'Falta la conexión de Twitch',409);
 let token;try{token=await twitchToken(env,request,Date.now())}catch{throw new Fault('app_token_unavailable',502)}
 const headers={'Client-Id':env.TWITCH_CLIENT_ID,Authorization:'Bearer '+token,'Content-Type':'application/json'};
 const endpoint='https://api.twitch.tv/helix/eventsub/subscriptions',current=[];
 let after;
 for(let i=0;i<10;i++){
  const r=await request(endpoint+(after?'?after='+encodeURIComponent(after):''),{headers});
  check(r.ok,'eventsub_list_http_'+r.status,502);const page=await r.json();
  check(Array.isArray(page?.data),'eventsub_list_invalid_schema',502);
  current.push(...page.data);after=page.pagination?.cursor;if(!after)break;
 }
 check(!after,'No se pudo completar la lectura de suscripciones',409);
 const result=[];
 for(const type of subs){
  const prior=current.find(x=>x.type===type&&x.condition?.broadcaster_user_id===owner&&['enabled','webhook_callback_verification_pending'].includes(x.status));
  let state=prior?(prior.transport?.callback===callback?prior.status:'Otro receptor activo'):'Sin alta';
  if(!prior&&register&&Date.now()<end){
   const body={type,version:'1',condition:{broadcaster_user_id:owner},transport:{method:'webhook',callback,secret:env.TWITCH_EVENTSUB_SECRET}};
   const r=await request(endpoint,{method:'POST',headers,body:JSON.stringify(body)});
   state=r.ok?'webhook_callback_verification_pending':'HTTP '+r.status;
  }
  result.push(type+' · '+state);
 }
 await mark(env.DB,'twitch',result.join(' / '));return result;
}
async function videoId(env){
 if(env.PD26_YT_VIDEO)return env.PD26_YT_VIDEO;
 const row=await env.DB.prepare('SELECT sync_json FROM terminal_state WHERE id=1').first();
 const v=JSON.parse(row?.sync_json||'{}')[ACTIVE_BROADCASTS_KEY]?.youtube?.filter(x=>x.channelId===channel&&/padoomsday/i.test(x.title)&&Date.now()-Date.parse(x.checkedAt)<900000)||[];
 return v.length===1?v[0].id:null;
}
async function google(env,resource,args){
 const url=new URL('https://www.googleapis.com/youtube/v3/'+resource);
 url.search=new URLSearchParams({...args,key:env.YOUTUBE_API_KEY});
 const r=await request(url);if(!r.ok)throw new Fault('YouTube · HTTP '+r.status,502);
 return r.json();
}
export async function lease(db,p,seconds){
 await sql(db,'INSERT OR IGNORE INTO pd26_sync(provider) VALUES(?)',p).run();
 const now=Date.now();
 return sql(db,'UPDATE pd26_sync SET lease=?,next_at=? WHERE provider=? AND next_at<=? RETURNING lease,cursor',crypto.randomUUID(),now+seconds*1000,p,now).first();
}
export async function complete(db,p,lock,delay,detail,cursor=null){
 const now=Date.now();
 await sql(db,'UPDATE pd26_sync SET lease=NULL,updated=?,next_at=?,detail=?,cursor=? WHERE provider=? AND lease=?',now,now+delay,detail,cursor,p,lock.lease).run();
}
export async function pull(env){
 if(!ytOK(env)||Date.now()<start||Date.now()>=end)return;
 await ensureSchema(env.DB);
 const db=env.DB,lock=await lease(db,'youtube',50);if(!lock)return;
 let state=JSON.parse(lock.cursor||'{}');
 try{
  const video=await videoId(env);
  check(/^[\w-]{11}$/.test(video||''),'Falta identificar el directo de Padoomsday',409);
  if(state.video!==video||!state.chat){
   const v=(await google(env,'videos',{id:video,part:'snippet,liveStreamingDetails'})).items?.[0];
   check(v?.id===video&&v.snippet?.channelId===channel&&v.snippet?.liveBroadcastContent==='live'&&v.liveStreamingDetails?.activeLiveChatId,'Sin chat activo del canal',409);
   state={video,chat:v.liveStreamingDetails.activeLiveChatId};
  }
  const data=await google(env,'liveChat/messages',{liveChatId:state.chat,part:'snippet',maxResults:'500',...(state.token?{pageToken:state.token}:{})});
  const batch=[];
  for(const m of data.items||[]){
   const sn=m.snippet;
   if(sn?.liveChatId!==state.chat)continue;
   const row=prepare('youtube',m,m.id,Date.parse(sn.publishedAt),sn.type);
   if(row)batch.push(row);
  }
  await stage(db,batch);
  state.token=data.nextPageToken||state.token;
  await complete(db,'youtube',lock,Math.max(15000,Number(data.pollingIntervalMillis)||0),'Chat · '+video+' · '+batch.length+' eventos en la última lectura',JSON.stringify(state));
 }catch(e){
  if(e.message==='YouTube · HTTP 400')state={};
  await complete(db,'youtube',lock,60000,e instanceof Fault?e.message:'Lectura no disponible',JSON.stringify(state));
 }
}

export async function ensureSchema(db){
 if(!db)throw new Error('DB unavailable');
 await db.batch([db.prepare("CREATE TABLE IF NOT EXISTS pd26_inbox (\n id INTEGER PRIMARY KEY AUTOINCREMENT, provider TEXT NOT NULL, event_id TEXT NOT NULL, kind TEXT NOT NULL,\n at INTEGER, actor TEXT, unit TEXT, qty INTEGER, note TEXT, received INTEGER NOT NULL,\n status TEXT NOT NULL, UNIQUE(provider,event_id)\n)"),db.prepare("CREATE INDEX IF NOT EXISTS pd26_pending ON pd26_inbox(status,id)"),db.prepare("CREATE TABLE IF NOT EXISTS pd26_sync (\n provider TEXT PRIMARY KEY, cursor TEXT, next_at INTEGER NOT NULL DEFAULT 0, lease TEXT, detail TEXT, updated INTEGER\n)")]);
}
async function preflight(env){
 const db=env.DB,lock=await lease(db,'youtube-preflight-v2',60);if(!lock)return;
 let detail='Sin credencial';
 if(ytOK(env))try{
  const d=await google(env,'channels',{id:channel,part:'id'});
  detail=d.items?.some(x=>x.id===channel)?'Canal verificado':'Canal no encontrado';
 }catch(e){detail=e instanceof Fault?e.message:'No disponible'}
 await complete(db,'youtube-preflight-v2',lock,detail==='Canal verificado'?3600000:300000,detail);
}
async function retireTwitch(env){
 if(!twitchOK(env)||!env.TWITCH_CLIENT_ID||!env.TWITCH_CLIENT_SECRET)return;
 await ensureSchema(env.DB);
 const db=env.DB,lock=await lease(db,'twitch-retire',90);if(!lock)return;
 let detail='Retirada pendiente',delay=300000;
 try{
  const token=await twitchToken(env,request,Date.now());
  const headers={'Client-Id':env.TWITCH_CLIENT_ID,Authorization:'Bearer '+token};
  const endpoint='https://api.twitch.tv/helix/eventsub/subscriptions';
  let after;
  for(let i=0;i<10;i++){
   const r=await request(endpoint+(after?'?after='+encodeURIComponent(after):''),{headers});
   check(r.ok);const page=await r.json();
   // Remove only this campaign's callback, never any pre-existing lifecycle subscription.
   for(const sub of page.data||[]){
    if(sub.condition?.broadcaster_user_id===owner&&subs.includes(sub.type)&&sub.transport?.callback===callback){
     const dropped=await request(endpoint+'?id='+encodeURIComponent(sub.id),{headers,method:'DELETE'});
     check(dropped.ok||dropped.status===404);
    }
   }
   after=page.pagination?.cursor;if(!after)break;
  }
  check(!after);detail='Altas temporales retiradas';delay=86400000;
 }catch{}
 await complete(db,'twitch-retire',lock,delay,detail);
}
export async function intakeCron(env){
 const now=Date.now();
 if(!configured(env)||!env.DB||!Number.isFinite(end)||now>=end+86400000)return;
 if(now>=end){
  if(now>=end+900000)await retireTwitch(env);
  return;
 }
 await ensureSchema(env.DB);
 const db=env.DB;
 const setup=async()=>{
  const lock=await lease(db,'twitch-setup-v2',90);if(!lock)return;
  let detail='Sin credencial';
  if(twitchOK(env)&&env.TWITCH_CLIENT_ID&&env.TWITCH_CLIENT_SECRET){
   try{await twitchSetup(env,true);detail='Consulta completada'}catch(e){detail=e instanceof Fault && /^(app_token_unavailable|eventsub_list_(http_[0-9]{3}|invalid_schema))$/.test(e.message)?e.message:'Consulta no disponible'}
  }
  await complete(db,'twitch-setup-v2',lock,300000,detail);
 };
 await Promise.allSettled([setup(),preflight(env),pull(env)]);
}
// Owner-only OAuth start uses the existing Terminal bearer-protected route.
// The administrative key stays in the form memory and is never stored or sent to Twitch.
function connectOwnerPage(){
 const nonce=crypto.randomUUID().replace(/-/g,'');
 const html=`<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Conectar Twitch · KGBlaze</title><style>html{color-scheme:dark}body{background:#111815;color:#dcfae6;font:16px system-ui;margin:0;display:grid;min-height:100vh;place-items:center}main{box-sizing:border-box;width:min(100% - 2rem,480px);padding:2rem;border:1px solid #53645b;border-radius:12px;background:#1a241e}h1{color:#ffdc8c;margin:0 0 1rem;font-size:1.55rem}label,input,button{display:block;width:100%;box-sizing:border-box}input,button{font:inherit;padding:.8rem;border:1px solid #728377;border-radius:6px;margin:.5rem 0 1rem}button{background:#ffdc8c;color:#17201a;font-weight:700;cursor:pointer}button:disabled{cursor:wait;opacity:.65}p{line-height:1.55}a{color:#ffdc8c}</style>
<main><h1>Conectar Twitch</h1><p>Autoriza la lectura de Bits y suscripciones para Padoomsday en la conexión existente de KGBlaze.</p><form id="owner"><label for="key">Clave administrativa de KGBlaze</label><input id="key" type="password" autocomplete="off" required><button id="next">Continuar a Twitch</button><p id="result" role="status"></p></form><a href="/events/padoomsday/api/connect/status">Estado de las conexiones</a></main>
<script nonce="${nonce}">document.getElementById('owner').addEventListener('submit',async e=>{e.preventDefault();const key=document.getElementById('key'),next=document.getElementById('next'),result=document.getElementById('result');let token=key.value.trim();key.value='';next.disabled=true;result.textContent='Conectando…';try{const r=await fetch('/departures/api/admin/recognition/twitch/start',{method:'POST',headers:{Authorization:'Bearer '+token},cache:'no-store'});token='';if(!r.ok)throw Error();const data=await r.json(),u=new URL(data.authorizeUrl);if(!data.ok||u.origin!=='https://id.twitch.tv'||u.pathname!=='/oauth2/authorize')throw Error();location.assign(u.href);}catch{result.textContent='No se pudo abrir la autorización. Revisa la clave o inténtalo de nuevo.';next.disabled=false;}finally{token=''}});</script></html>`;
 return new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-"+nonce+"'; connect-src 'self'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'"}});
}

export async function intakeRoute(req,env){
 const u=new URL(req.url),prefix=ROOT+'api/connect/';
 if(u.hostname!=='kgblaze.dpdns.org'||!u.pathname.startsWith(prefix))return null;
 const name=u.pathname.slice(prefix.length);
 if(!configured(env))return answer(404);
 if(name==='twitch'||name==='kofi')return incoming(req,env,name);
 if(name==='authorize-twitch'&&req.method==='GET'&&Date.now()<end)return connectOwnerPage();
 if(name!=='status'||req.method!=='GET')return answer(404);
 // Read-only, no provider requests and no private records in this response.
 try{
  const db=env.DB;
  const last=Object.fromEntries((await rows(db,'SELECT provider,detail FROM pd26_sync')).map(x=>[x.provider,x.detail]));
  const tw=Object.fromEntries(subs.map(t=>{
   const value=(last.twitch||'').split(' / ').find(x=>x.startsWith(t+' · '))?.split(' · ')[1];
   return [t,!twitchOK(env)?'not_configured':value==='enabled'?'connected':value==='webhook_callback_verification_pending'?'verification_pending':value==='Otro receptor activo'?'other_receiver':/^HTTP [45][0-9]{2}$/.test(value||'')?value.toLowerCase().replace(' ','_'):'pending'];
  }));
  const yd=last['youtube-preflight-v2'],td=last['twitch-setup-v2'];
  const data={enabled:true,twitchSetup:td==='Consulta completada'?'checked':td==='Sin credencial'?'not_configured':/^(app_token_unavailable|eventsub_list_(http_[0-9]{3}|invalid_schema))$/.test(td||'')?td:td?'check_required':'pending',window:{start:new Date(start).toISOString(),end:new Date(end).toISOString()},twitch:tw,youtube:!ytOK(env)?'not_configured':last.youtube?.startsWith('Chat · ')?'chat_connected':last['youtube-preflight-v2']==='Canal verificado'?'channel_verified_waiting_for_live':yd&&/^YouTube · HTTP [0-9]{3}$/.test(yd)?yd.split(' ').pop().replace(/^/,'http_'):yd?'check_required':'pending',kofi:!koOK(env)?'not_configured':last.kofi==='Entrega autenticada'?'connected':'awaiting_webhook'};
  return Response.json(data,{headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
 }catch{return Response.json({enabled:true,state:'initializing'},{headers:{'Cache-Control':'no-store'}})}
}
