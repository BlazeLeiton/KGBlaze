import {intakeRoute as pd26IntakeRoute,intakeCron as pd26IntakeCron} from './pd26-intake.mjs';
import {artworkSources,releaseArtwork} from './music-artwork.mjs';
import {serveArtwork} from './music-artwork-cache.mjs';
import {EMPTY_AGENDA,normalizeEditorial,publishReconcile,publicAgenda,toSyncEnvelope,nowISO} from './core.mjs';
import {runManualYouTubePreflight} from '../experiments/youtube-matching/preflight.mjs';
import {readYouTubeKnownVideos} from '../experiments/youtube-matching/read-only-source.mjs';
import {runScheduledYouTubeSync} from './youtube-sync.mjs';
import {LIMBO_ASSET_PATHS} from './partnerships-limbo.mjs';
import {PARTNERSHIP_PATHS,PARTNERSHIP_HERO_ASSETS,partnershipsPage} from './partnerships-page.mjs';
import {projectPartnershipsAudience} from './partnerships-projection.mjs';
import {PARTNERSHIPS_CONTACT_PATH} from './partnerships-http.mjs';
import {readPartnershipContactInbox,deletePartnershipContact,purgePartnershipContact} from './partnerships-contact.mjs';
import {syncPartnershipsAudience,readPartnershipsAudience,deletePartnershipsAudience} from './partnerships-audience.mjs';
import {syncAPISHGrowth} from './partnerships-apish.mjs';
import {syncTwitchHistory,readTwitchHistory,deleteTwitchHistory} from './twitch-history.mjs';
import {handleTwitchLifecycleWebhook,manageTwitchLifecycle,TWITCH_LIFECYCLE_CALLBACK} from './twitch-lifecycle.mjs';
import {musicRadarView,syncMusicRadar} from './music-publication-radar.mjs';
import {MUSIC_RADAR_HTML} from './music-radar-page.mjs';
import {ACTIVE_BROADCASTS_KEY,projectActiveBroadcasts,syncActiveBroadcasts} from './active-broadcasts.mjs';
import {routePortalRequest} from './portal-route.mjs';
import {privacyNotice} from './privacy-notice.mjs';
import {termsOfService} from './terms-of-service.mjs';
import {TIMELINE_PATH,timelinePage,timelineLocale} from './timeline-page.mjs';
import {ABOUT_PATH,ABOUT_ASSET_PATHS,aboutPage} from './about-page.mjs';
import {TIMELINE_ASSET_PATHS} from './timeline-media.mjs';
import {SPECIAL_EVENT_PATH,specialEventResponse} from './special-events.mjs';
import {campaignChrome,withSpecialEvent} from './special-event-chrome.mjs';
import {TWITCH_OWNER_CALLBACK_PATH} from './recognition-twitch-oauth.mjs';
import {RECOGNITION_PUBLIC_PATH,readPublicTwitchRecognition,
 readPrivateTwitchRecognitionStatus,syncDailyTwitchRecognition,
 setTwitchRecognitionConsent} from './recognition-twitch-membership.mjs';
import {readPublicYouTubeRecognition} from './recognition-youtube-membership.mjs';
import {startTwitchOwnerConnection,finishTwitchOwnerConnection,
 statusTwitchOwnerConnection,refreshStoredTwitchOwnerConnection,
 disconnectStoredTwitchOwnerConnection,readStoredTwitchSubscriptionStatus,
 syncStoredTwitchActiveSubscribers} from './recognition-twitch-connection.mjs';
import {EXTENSION_PATHS,extensionAgenda,extensionCatalog,extensionResponse} from './twitch-extension-public.mjs';
import {MUSIC_PATHS,MUSIC_LEGACY_PATHS,MUSIC_DATA_PATHS,MUSIC_TYPE_PATH,musicPage,musicStateData} from './music-page.mjs';
import {VIEWER_CSS,VIEWER_JS} from './viewer-enhancements.mjs';
import {VIEWER_PORTAL_CSS} from './viewer-portal-chrome.mjs';
import {VIEWER_PORTAL_PREFIX,VIEWER_PORTAL_SUFFIX,VIEWER_PORTAL_DESC,VIEWER_PORTAL_LEGEND,VIEWER_PORTAL_SSR_JS,VIEWER_PORTAL_MENU_JS} from './viewer-portal-ssr.mjs';
import {DASHBOARD_HTML} from './dashboard-page.mjs';
import {validTwitchCategoryName,getTwitchBoxArt,getEventTwitchArt} from './twitch-box-art.mjs';
import {SOCIAL_PREVIEW_CRON,socialPreviewMonday,generateDailySocialPreview} from './social-preview.mjs';
const HEADERS={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
// Canal verificado en Stage 1; su ID público no es una credencial.
const VERIFIED_YOUTUBE_CHANNEL_ID='UCRd_uwPjrsf6Z3CRXwNehEQ';
const json=(body,status=200,extra={})=>new Response(JSON.stringify(body),{status,headers:{...HEADERS,...extra}});
const err=(status,code,detail)=>json({ok:false,error:code,detail},status);
function localCors(req,env){
 const origin=req.headers.get('Origin');
 if(!origin)return {};
 const allowed=origin==='null'||origin==='http://localhost'||/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)||origin===env.ADMIN_ALLOWED_ORIGIN||origin===new URL(req.url).origin;
 return allowed?{'Access-Control-Allow-Origin':origin,'Vary':'Origin','Access-Control-Allow-Headers':'Authorization, Content-Type, X-Relight-Preview-Only','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Max-Age':'300'}:{};
}
async function authorized(req,env){
 const v=req.headers.get('Authorization')||'',secret=env.ADMIN_TOKEN||'';
 if(!secret||!v.startsWith('Bearer '))return false;
 const enc=new TextEncoder(),a=new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(v.slice(7)))),b=new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(secret)));
 let diff=0;for(let i=0;i<a.length;i++)diff|=a[i]^b[i];return diff===0;
}
async function getState(env){
 const row=await env.DB.prepare('SELECT revision,editorial_json,sync_json,updated_at FROM terminal_state WHERE id=1').first();
 return row?{revision:row.revision,editorial:JSON.parse(row.editorial_json),sync:JSON.parse(row.sync_json),updatedAt:row.updated_at}:
 {revision:0,editorial:EMPTY_AGENDA(),sync:{},updatedAt:null};
}
async function storeEditorial(env,old,next){
 const t=nowISO();
 if(old.revision===0&&old.updatedAt===null){
  const r=await env.DB.prepare('INSERT OR IGNORE INTO terminal_state (id,revision,editorial_json,sync_json,updated_at) VALUES (1,1,?,?,?)').bind(JSON.stringify(next),JSON.stringify(old.sync),t).run();
  if(r.meta.changes!==1)return false;
 }else{
  const r=await env.DB.prepare('UPDATE terminal_state SET revision=revision+1, editorial_json=?,updated_at=? WHERE id=1 AND revision=?').bind(JSON.stringify(next),t,old.revision).run();
  if(r.meta.changes!==1)return false;
 }
 await env.DB.prepare("INSERT INTO terminal_audit (revision,source,happened_at,note) VALUES (?,'editor',?,'Actualización editorial desde operativo local')").bind(old.revision+1,t).run();
 return true;
}
async function savePreview(req,env,revision){
 const type=req.headers.get('Content-Type')||'';
 if(!type.startsWith('image/png'))return err(415,'PNG_REQUIRED');
 if(Number(req.headers.get('Content-Length')||0)>2_500_000)return err(413,'PREVIEW_TOO_LARGE');
 const buf=await req.arrayBuffer();if(buf.byteLength>2_500_000)return err(413,'PREVIEW_TOO_LARGE');
 const b=new Uint8Array(buf);if(b.length<24||[137,80,78,71,13,10,26,10].some((x,i)=>x!==b[i]))return err(400,'BAD_PNG');
 const w=(b[16]<<24)|(b[17]<<16)|(b[18]<<8)|b[19],h=(b[20]<<24)|(b[21]<<16)|(b[22]<<8)|b[23];
 if(w!==1080||h!==1080)return err(400,'PNG_MUST_BE_1080_SQUARE');
 const week=req.headers.get('X-Terminal-Week')||'';if(!/^\d{4}-\d\d-\d\d$/.test(week))return err(400,'WEEK_REQUIRED');
 await env.DB.prepare("INSERT INTO terminal_preview (id,week,mime,payload,updated_at) VALUES (1,?,'image/png',?,?) ON CONFLICT(id) DO UPDATE SET week=excluded.week,payload=excluded.payload,updated_at=excluded.updated_at").bind(week,new Uint8Array(buf),nowISO()).run();
 return json({ok:true,week,revision});
}
async function handler(req,env){
 const url=new URL(req.url),path=url.pathname,method=req.method;
 if(path==='/api/health'&&method==='GET')return json({ok:true,service:'kgblaze-terminal',database:!!env.DB,version:'preview-0.1'});
 // Historical Twitch OAuth callback is deliberately the only root-level
 // unauthenticated OAuth route. A random, hashed D1 state acts as CSRF proof.
 // Never echo the provider code, tokens, state or error description.
 if(path===TWITCH_OWNER_CALLBACK_PATH){
  if(method!=='GET')return err(405,'METHOD_NOT_ALLOWED');
  if(url.origin!=='https://kgblaze.dpdns.org'||
     env.RECOGNITION_TWITCH_OAUTH_ENABLED!=='true')
   return err(404,'NOT_FOUND');
  // Reject parameter pollution before touching D1 or calling Twitch.
  if(url.searchParams.getAll('state').length!==1||
     url.searchParams.getAll('code').length>1||
     url.searchParams.getAll('error').length>1)
   return err(400,'INVALID_OAUTH_CALLBACK');
  const result=await finishTwitchOwnerConnection(env,{
   state:url.searchParams.get('state'),code:url.searchParams.get('code'),
   error:url.searchParams.get('error')
  });
  const safe={
   'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store',
   'Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow, noarchive',
   'X-Content-Type-Options':'nosniff',
   'Content-Security-Policy':"default-src 'none'; base-uri 'none'; frame-ancestors 'none'"
  };
  // Static, non-sensitive incident classes only: never echo code, state,
  // token, Twitch provider body, channel ID or any secret. The raw URL is
  // deliberately NOT logged or reflected back into the response.
  const failureCodes={
   invalid_or_expired_state:'TW-01',
   authorization_not_granted:'TW-02',
   provider_token_exchange_rejected:'TW-03',
   provider_token_response_invalid:'TW-04',
   provider_token_validation_failed:'TW-05',
   provider_client_mismatch:'TW-06',
   provider_owner_mismatch:'TW-07',
   provider_scope_missing:'TW-08',
   provider_token_expired:'TW-09',
   provider_request_unavailable:'TW-10',
   authorization_unavailable:'TW-11',
   private_storage_unavailable:'TW-12',
   missing_encryption_key:'TW-13',
   disabled_or_not_configured:'TW-14',
   invalid_provider_expiry:'TW-15'
  };
  const incident=failureCodes[result.reason]||'TW-99';
  return new Response(result.ok?
   'Autorización de Twitch guardada de forma privada. Puedes cerrar esta pestaña.':
   'No se completó la autorización privada de Twitch. Código: '+incident+
   '. Vuelve al panel de administración. No compartas el enlace OAuth.',
   {status:result.ok?200:400,headers:safe});
 }
 if(!env.DB&&['/api/public','/agenda_publica.json'].includes(path))return err(503,'DATABASE_NOT_CONFIGURED');
 if(!env.DB&&(path.startsWith('/api/')||path==='/og-semana.png'))return err(503,'DATABASE_NOT_CONFIGURED');
 // Public recognition is source-isolated: YouTube first, then Twitch.
 // YouTube remains [] until allowlist, private D1 and publication flags pass;
 // Twitch's existing consent/freshness/trial gates are unchanged.
 if(path===RECOGNITION_PUBLIC_PATH){
  if(method!=='GET')return err(405,'METHOD_NOT_ALLOWED');
  if(url.origin!=='https://kgblaze.dpdns.org')return err(404,'NOT_FOUND');
  const twitch=await readPublicTwitchRecognition(env);
  const youtube=await readPublicYouTubeRecognition(env);
  // Preserve exact historic Twitch response when YouTube is disabled/empty.
  // Add the ordered youtube key only for consented, fresh YouTube members.
  const publicPayload=youtube.length?
   {ok:true,youtube,twitch:twitch.twitch||[]}:twitch;
  return json(publicPayload,200,{'Cache-Control':'no-store'});
 }
 if((path==='/api/public'||path==='/agenda_publica.json')&&method==='GET'){
  const d=await getState(env);
  const editorialView=publicAgenda(d.editorial,d.sync,d.revision);
  const representation=env.ACTIVE_BROADCASTS_ENABLED==='true'?
   projectActiveBroadcasts(editorialView,d.sync[ACTIVE_BROADCASTS_KEY]):editorialView;
  const body=JSON.stringify(representation);
  // responseGeneratedAt is deliberately volatile (current request time).
  // A WEAK ETag compares the stable semantic agenda + all visible sync data.
  // Changing one verified status invalidates the validator immediately.
  const {responseGeneratedAt:_responseTime,...stable}=representation;
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(stable)));
  const etag='W/"'+Array.from(new Uint8Array(digest).slice(0,16),b=>b.toString(16).padStart(2,'0')).join('')+'"';
  const headers={...HEADERS,'Cache-Control':'private, no-cache, must-revalidate','ETag':etag};
  if((req.headers.get('If-None-Match')||'').split(',').some(v=>v.trim()===etag))
   return new Response(null,{status:304,headers});
  return new Response(body,{status:200,headers});
 }
 // Public read-only image URL, restricted to categories in the published agenda.
 // No arbitrary API proxy, editorial writes, stream status changes or secrets exposed.
 if(path==='/api/public/twitch-box-art'&&method==='GET'){
  const d=await getState(env);
  const eventId=url.searchParams.get('eventId');
  // The eventId form supports both YouTube-only and Twitch entries, without
  // exposing arbitrary search queries or accepting a caller-controlled title.
  if(eventId!==null){
   if(!eventId||eventId.length>180)return err(400,'INVALID_EVENT_ID');
   const visible=env.ACTIVE_BROADCASTS_ENABLED==='true'?
    projectActiveBroadcasts(publicAgenda(d.editorial,d.sync,d.revision),d.sync[ACTIVE_BROADCASTS_KEY]).events:d.editorial.events;
   const event=visible.find(e=>e.id===eventId&&
    Array.isArray(e.platforms)&&e.platforms.some(p=>p==='yt'||p==='tw'));
   if(!event)return err(404,'EVENT_NOT_PUBLISHED');
   let found={artUrl:null,source:null};
   try{found=await getEventTwitchArt(event,env);}
   catch{ /* Fail closed. The viewer uses category/title art or its general default. */ }
   return json({ok:true,...found},200,{'Cache-Control':'public,max-age=900'});
  }
  // Preserve the Stage 12 read-only diagnostic endpoint for published categories.
  const name=url.searchParams.get('name')||'';
  if(!validTwitchCategoryName(name))return err(400,'INVALID_TWITCH_CATEGORY');
  const normalized=name.trim();
  const published=d.editorial.events.some(e=>
   Array.isArray(e.platforms)&&e.platforms.some(p=>p==='yt'||p==='tw')&&
   typeof e.category==='string'&&e.category.trim().toLocaleLowerCase()===normalized.toLocaleLowerCase());
  if(!published)return err(404,'CATEGORY_NOT_PUBLISHED');
  let artUrl=null;
  try{artUrl=await getTwitchBoxArt(normalized,env);}
  catch{ /* Fail closed: the viewer uses its editorial artwork. */ }
  return json({ok:true,artUrl},200,{'Cache-Control':'public,max-age=900'});
 }
 if(path==='/og-semana.png'&&method==='GET'){
  const r=await env.DB.prepare('SELECT week,payload FROM terminal_preview WHERE id=1').first();
  if(!r||r.week!==socialPreviewMonday())return new Response('No hay vista previa publicada',{status:404,headers:{'Cache-Control':'no-store'}});
  return new Response(r.payload instanceof Uint8Array||r.payload instanceof ArrayBuffer?r.payload:new Uint8Array(r.payload),{headers:{'Content-Type':'image/png','Cache-Control':'public,max-age=60','X-Terminal-Week':r.week}});
 }
 if(!path.startsWith('/api/admin/'))return null;
 const cors=localCors(req,env);
 if(method==='OPTIONS')return Object.keys(cors).length?new Response(null,{status:204,headers:cors}):err(403,'ORIGIN_NOT_ALLOWED');
 if(req.headers.has('Origin')&&!Object.keys(cors).length)return err(403,'ORIGIN_NOT_ALLOWED');
 if(!await authorized(req,env))return json({ok:false,error:'UNAUTHORIZED'},401,cors);
 if(path==='/api/admin/partnerships/contact'){
  if(url.origin!=='https://kgblaze.dpdns.org'||(req.headers.has('Origin')&&req.headers.get('Origin')!==url.origin))return err(403,'ORIGIN_NOT_ALLOWED');
  const headers={'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow, noarchive'};
  if(method==='GET'){const r=await readPartnershipContactInbox(env);return json(r,r.ok?200:503,headers);}
  if(method==='POST'&&url.searchParams.get('action')==='delete'&&req.headers.get('X-Relight-Preview-Only')==='partnerships-contact-delete'){const r=await deletePartnershipContact(env,url.searchParams.get('id'));return json(r,r.ok?200:r.status,headers);}
  return json({ok:false,error:'INVALID_ACTION'},400,headers);
 }
 if(path==='/api/admin/partnerships/twitch-eventsub'){
  if(url.origin!=='https://kgblaze.dpdns.org'||(req.headers.has('Origin')&&req.headers.get('Origin')!==url.origin))return err(403,'ORIGIN_NOT_ALLOWED');
  if(method!=='GET'&&(method!=='POST'||req.headers.get('X-Relight-Preview-Only')!=='twitch-eventsub-register'))return err(400,'EXPLICIT_CONFIRMATION_REQUIRED');
  const r=await manageTwitchLifecycle(env,{register:method==='POST'});return json(r,r.ok?200:503,{'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'});
 }
 if(path==='/api/admin/partnerships/twitch-history'){
  if(url.origin!=='https://kgblaze.dpdns.org'||(req.headers.has('Origin')&&req.headers.get('Origin')!==url.origin))return err(403,'ORIGIN_NOT_ALLOWED');
  const headers={'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow, noarchive'};
  if(method==='GET'){const r=await readTwitchHistory(env);return json(r,r.ok?200:503,headers);}
  if(method==='POST'&&url.searchParams.get('action')==='delete'&&req.headers.get('X-Relight-Preview-Only')==='twitch-history-delete'){const r=await deleteTwitchHistory(env);return json(r,r.ok?200:503,headers);}
  return json({ok:false,error:'INVALID_ACTION'},400,headers);
 }
 if(path==='/api/admin/partnerships/audience'){
  if(url.origin!=='https://kgblaze.dpdns.org'||(req.headers.has('Origin')&&req.headers.get('Origin')!==url.origin))return err(403,'ORIGIN_NOT_ALLOWED');
  const headers={'Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow, noarchive'};
  if(method==='GET'){const result=await readPartnershipsAudience(env);return json(result,result.ok?200:503,headers);}
  if(method==='POST'){
   const action=url.searchParams.get('action');
   if(action!=='refresh'&&action!=='delete'&&action!=='apish-refresh')return json({ok:false,error:'INVALID_ACTION'},400,headers);
   if(req.headers.get('X-Relight-Preview-Only')!=='partnerships-'+action)return json({ok:false,error:'EXPLICIT_CONFIRMATION_REQUIRED'},400,headers);
   if(action==='apish-refresh'){const status=await syncAPISHGrowth(env);const ok=['ok','already_attempted'].includes(status);return json({ok,status},ok?200:503,headers);}
   const result=action==='refresh'?await syncPartnershipsAudience(env,{manual:true}):await deletePartnershipsAudience(env);
   return json(result,result.ok?200:503,headers);
  }
  return json({ok:false,error:'METHOD_NOT_ALLOWED'},405,headers);
 }
 // Independent from Terminal editorial state and its YouTube sync. Never
 // start high-privilege OAuth from a file:// or third-party Origin.
 if(path.startsWith('/api/admin/recognition/twitch/')){
  if(req.headers.has('Origin')&&req.headers.get('Origin')!==url.origin)
   return err(403,'ORIGIN_NOT_ALLOWED');
  const privateHeaders={...cors,'Referrer-Policy':'no-referrer'};
  if(path==='/api/admin/recognition/twitch/start'&&method==='POST'){
   const started=await startTwitchOwnerConnection(env);
   return json(started,started.ok?200:503,privateHeaders);
  }
  if(path==='/api/admin/recognition/twitch/status'&&method==='GET'){
   const status=await statusTwitchOwnerConnection(env);
   return json(status,status.ok?200:503,privateHeaders);
  }
  if(path==='/api/admin/recognition/twitch/refresh'&&method==='POST'){
   const result=await refreshStoredTwitchOwnerConnection(env);
   return json(result,result.ok?200:503,privateHeaders);
  }

  // CP13: explicit owner-admin ONLY, read-only Twitch active subscription checks.
  // Neither route exposes a full Twitch subscriber list to any HTTP client.
  if(path==='/api/admin/recognition/twitch/subscription-summary'&&method==='GET'){
   if(req.headers.get('X-Relight-Recognition-Confirm')!=='read-subscription-status')
    return json({ok:false,error:'EXPLICIT_READ_CONFIRMATION_REQUIRED'},400,privateHeaders);
   const result=await readStoredTwitchSubscriptionStatus(env,{mode:'summary'});
   return json(result,result.ok?200:result.reason==='rate_limited'?429:503,privateHeaders);
  }
  if(path==='/api/admin/recognition/twitch/check-subscribers'&&method==='POST'){
   if(req.headers.get('X-Relight-Recognition-Confirm')!=='read-subscription-status')
    return json({ok:false,error:'EXPLICIT_READ_CONFIRMATION_REQUIRED'},400,privateHeaders);
   if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('Content-Type')||''))
    return json({ok:false,error:'JSON_REQUIRED'},415,privateHeaders);
   if(Number(req.headers.get('Content-Length')||0)>4096)
    return json({ok:false,error:'BODY_TOO_LARGE'},413,privateHeaders);
   let body;
   try{
    const raw=await req.text();
    if(raw.length>4096)return json({ok:false,error:'BODY_TOO_LARGE'},413,privateHeaders);
    body=JSON.parse(raw);
   }catch{return json({ok:false,error:'INVALID_JSON'},400,privateHeaders);}
   const userIds=body?.userIds;
   if(!Array.isArray(userIds)||userIds.length<1||userIds.length>100||
      userIds.some(id=>typeof id!=='string'||!/^[0-9]{1,24}$/.test(id))||
      new Set(userIds).size!==userIds.length)
    return json({ok:false,error:'INVALID_USER_IDS'},400,privateHeaders);
   const result=await readStoredTwitchSubscriptionStatus(env,{mode:'targeted',userIds});
   return json(result,result.ok?200:result.reason==='rate_limited'?429:503,privateHeaders);
  }

  // CP15: private roster materialization, OFF in production until separate
  // D1 schema is owner-applied and an independent feature flag is enabled.
  // Never return names or IDs; reject anonymous/root aliases as before.
  if(path==='/api/admin/recognition/twitch/sync-status-cache'&&method==='POST'){
   if(req.headers.get('X-Relight-Recognition-Confirm')!=='sync-private-subscriber-cache')
    return json({ok:false,error:'EXPLICIT_SYNC_CONFIRMATION_REQUIRED'},400,privateHeaders);
   const result=await syncStoredTwitchActiveSubscribers(env);
   return json(result,result.ok?200:503,privateHeaders);
  }
  // CP26: owner-only scalable recognition management. No roster, ID or
  // token is included in anonymous responses, and no chat bot is connected.
  if(path==='/api/admin/recognition/twitch/members/status'&&method==='GET'){
   if(req.headers.get('X-Relight-Recognition-Confirm')!=='inspect-recognition')
    return json({ok:false,error:'EXPLICIT_CONFIRMATION_REQUIRED'},400,privateHeaders);
   const result=await readPrivateTwitchRecognitionStatus(env);
   return json(result,result.ok?200:503,privateHeaders);
  }
  if(path==='/api/admin/recognition/twitch/members/sync'&&method==='POST'){
   if(req.headers.get('X-Relight-Recognition-Confirm')!=='sync-daily-recognition')
    return json({ok:false,error:'EXPLICIT_CONFIRMATION_REQUIRED'},400,privateHeaders);
   const result=await syncDailyTwitchRecognition(env,{force:true});
   return json(result,result.ok?200:503,privateHeaders);
  }
  if(path==='/api/admin/recognition/twitch/members/consent'&&method==='POST'){
   if(req.headers.get('X-Relight-Recognition-Confirm')!=='change-recognition-consent')
    return json({ok:false,error:'EXPLICIT_CONFIRMATION_REQUIRED'},400,privateHeaders);
   if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('Content-Type')||''))
    return json({ok:false,error:'JSON_REQUIRED'},415,privateHeaders);
   if(Number(req.headers.get('Content-Length')||0)>512)
    return json({ok:false,error:'BODY_TOO_LARGE'},413,privateHeaders);
   let body;
   try{
    const raw=await req.text();
    if(raw.length>512)return json({ok:false,error:'BODY_TOO_LARGE'},413,privateHeaders);
    body=JSON.parse(raw);
   }catch{return json({ok:false,error:'INVALID_JSON'},400,privateHeaders)}
   if(!body||Object.keys(body).sort().join(',')!=='attested,login,state')
    return json({ok:false,error:'INVALID_CONSENT_UPDATE'},400,privateHeaders);
   const result=await setTwitchRecognitionConsent(env,{
    login:body.login,state:body.state,attested:body.attested
   });
   return json(result,result.ok?200:503,privateHeaders);
  }
  // Deliberately independent of the OAuth enabled flag: this must remain
  // available for emergency disconnection after a flag has been disabled.
  if(path==='/api/admin/recognition/twitch/disconnect'&&method==='POST'){
   if(req.headers.get('X-Relight-Recognition-Confirm')!=='disconnect-twitch-owner')
    return json({ok:false,error:'EXPLICIT_CONFIRMATION_REQUIRED'},400,privateHeaders);
   const result=await disconnectStoredTwitchOwnerConnection(env);
   return json(result,result.ok?200:503,privateHeaders);
  }
  return json({ok:false,error:'NOT_FOUND'},404,privateHeaders);
 }
 const d=await getState(env);
 if(path==='/api/admin/snapshot'&&method==='GET')return json({schema:'terminal-admin-v1',revision:d.revision,editorial:d.editorial,sync:toSyncEnvelope(d.sync,d.revision),updatedAt:d.updatedAt},200,cors);
 if(path==='/api/admin/sync'&&method==='GET')return json(toSyncEnvelope(d.sync,d.revision),200,cors);
 if(path==='/api/admin/music-radar'&&method==='GET')return json(musicRadarView(env,d.sync),200,cors);
 // Inspect the ACTUAL published YouTube title/description/tags by public video ID.
 // Private, explicitly read-only, uses one videos.list (no search.list) and no D1 writes.
 if(path==='/api/admin/youtube-video-audit'&&method==='GET'){
  if(env.YOUTUBE_PREVIEW_ENABLED!=='true')return json({ok:false,error:'YOUTUBE_PREFLIGHT_DISABLED'},503,cors);
  if(req.headers.get('X-Relight-Preview-Only')!=='ack-read-only')return json({ok:false,error:'PREVIEW_ACK_REQUIRED'},400,cors);
  const videoId=url.searchParams.get('videoId');
  if(!/^[A-Za-z0-9_-]{11}$/.test(videoId||''))return json({ok:false,error:'INVALID_VIDEO_ID'},400,cors);
  if(!env.YOUTUBE_API_KEY||env.YOUTUBE_CHANNEL_ID!==VERIFIED_YOUTUBE_CHANNEL_ID)
   return json({ok:false,error:'YOUTUBE_PREFLIGHT_NOT_CONFIGURED'},503,cors);
  if(typeof env.YOUTUBE_PREVIEW_LIMITER?.limit!=='function')
   return json({ok:false,error:'YOUTUBE_RATE_LIMIT_NOT_CONFIGURED'},503,cors);
  let allowed;
  try{allowed=(await env.YOUTUBE_PREVIEW_LIMITER.limit({key:'terminal-youtube-metadata-audit'}))?.success===true;}
  catch{return json({ok:false,error:'YOUTUBE_RATE_LIMIT_UNAVAILABLE'},503,cors);}
  if(!allowed)return json({ok:false,error:'YOUTUBE_RATE_LIMITED'},429,cors);
  try{
   const evidence=await readYouTubeKnownVideos({
    ownedChannelId:VERIFIED_YOUTUBE_CHANNEL_ID,apiKey:env.YOUTUBE_API_KEY,
    fetchImpl:fetch,videoIds:[videoId],now:()=>new Date()
   });
   const v=evidence.resources[0];
   if(evidence.discoveryComplete!==true||v?.id!==videoId||v?.snippet?.channelId!==VERIFIED_YOUTUBE_CHANNEL_ID)
    return json({ok:false,error:'YOUTUBE_VIDEO_NOT_OWNED_OR_UNAVAILABLE'},404,cors);
   const sn=v.snippet,live=v.liveStreamingDetails||{};
   return json({ok:true,readOnly:true,videoId,
    channelId:sn.channelId,title:sn.title||'',description:sn.description||'',
    tags:Array.isArray(sn.tags)?sn.tags:[],publishedAt:sn.publishedAt||null,
    liveBroadcastContent:sn.liveBroadcastContent||null,
    scheduledStartTime:live.scheduledStartTime||null,
    actualStartTime:live.actualStartTime||null,
    actualEndTime:live.actualEndTime||null
   },200,cors);
  }catch{return json({ok:false,error:'YOUTUBE_VIDEO_AUDIT_UNAVAILABLE'},503,cors);}
 }

 // Manual preflight, DISABLED until feature flag + private credentials are explicitly configured.
 // No DB writes; never creates verified or matchConfirmed platform observations.
 if(path==='/api/admin/youtube-preflight'&&method==='POST'){
  if(env.YOUTUBE_PREVIEW_ENABLED!=='true')return json({ok:false,error:'YOUTUBE_PREFLIGHT_DISABLED'},503,cors);
  if(req.headers.get('X-Relight-Preview-Only')!=='ack-read-only')return json({ok:false,error:'PREVIEW_ACK_REQUIRED'},400,cors);
  if(!env.YOUTUBE_API_KEY||!env.YOUTUBE_CHANNEL_ID)return json({ok:false,error:'YOUTUBE_PREFLIGHT_NOT_CONFIGURED'},503,cors);
  if(env.YOUTUBE_CHANNEL_ID!==VERIFIED_YOUTUBE_CHANNEL_ID)return json({ok:false,error:'YOUTUBE_CHANNEL_MISMATCH'},503,cors);
  // Fail closed without a platform-provided limiter. Not a global daily quota.
  if(typeof env.YOUTUBE_PREVIEW_LIMITER?.limit!=='function')return json({ok:false,error:'YOUTUBE_RATE_LIMIT_NOT_CONFIGURED'},503,cors);
  let allowed;
  try{
   const decision=await env.YOUTUBE_PREVIEW_LIMITER.limit({key:'terminal-youtube-manual-preview'});
   allowed=decision?.success===true;
  }catch{return json({ok:false,error:'YOUTUBE_RATE_LIMIT_UNAVAILABLE'},503,cors);}
  if(!allowed)return json({ok:false,error:'YOUTUBE_RATE_LIMITED'},429,cors);
  try{
   const report=await runManualYouTubePreflight({...d.editorial,revision:d.revision},{
    ownedChannelId:env.YOUTUBE_CHANNEL_ID,apiKey:env.YOUTUBE_API_KEY,fetchImpl:fetch,
    now:()=>new Date()
   });
   return json(report,200,cors);
  }catch{
   // Do not log egress URLs, API response data or tokens.
   return json({ok:false,error:'YOUTUBE_PREFLIGHT_UNAVAILABLE'},503,cors);
  }
 }

 if(path==='/api/admin/publish'&&method==='POST'){
  if(Number(req.headers.get('Content-Length')||0)>5_200_000)return json({error:'TOO_LARGE'},413,cors);
  let body;try{const raw=await req.text();if(raw.length>5_200_000)return json({error:'TOO_LARGE'},413,cors);body=JSON.parse(raw);}catch{return json({error:'INVALID_JSON'},400,cors);}
  let check;try{check=publishReconcile(d.editorial,body.agenda,d.sync,body.baseRevision,d.revision);}catch(e){return json({ok:false,error:'INVALID_AGENDA',detail:e.message},400,cors);}
  if(!check.ok)return json(check,check.code,cors);
  if(!await storeEditorial(env,d,check.agenda))return json({ok:false,error:'CONFLICT_REVISION',detail:'El servidor cambió durante la publicación'},409,cors);
  return json({ok:true,revision:d.revision+1,publishedAt:nowISO(),events:check.agenda.events.length},200,cors);
 }
 if(path==='/api/admin/social-preview-refresh'&&method==='POST'){
  try{
   const result=await generateDailySocialPreview(env);
   return json(result,result.ok?200:503,cors);
  }catch{
   return json({ok:false,reason:'SOCIAL_PREVIEW_UNAVAILABLE'},503,cors);
  }
 }
 if(path==='/api/admin/preview'&&method==='POST'){
  const result=await savePreview(req,env,d.revision);const h=new Headers(result.headers);for(const [k,v] of Object.entries(cors))h.set(k,v);return new Response(result.body,{status:result.status,headers:h});
 }
 return json({error:'NOT_FOUND'},404,cors);
}
export default {
 async fetch(req,env,ctx){
  try{
   if(req.url===TWITCH_LIFECYCLE_CALLBACK)return handleTwitchLifecycleWebhook(req,env);
   const intake=await pd26IntakeRoute(req,env);if(intake)return intake;
   const routed=routePortalRequest(req);
   if(routed.response)return routed.response;
   const requestURL=new URL(routed.request.url);
   const dashboardPath=requestURL.pathname;
   if(routed.isPortal&&dashboardPath===SPECIAL_EVENT_PATH)return specialEventResponse(req);
   if(routed.isPortal&&EXTENSION_PATHS.has(dashboardPath)){
    if(!['GET','HEAD'].includes(req.method))return extensionResponse(req,{ok:false,error:'METHOD_NOT_ALLOWED'},405);
    if(dashboardPath.endsWith('/catalog'))return extensionResponse(req,extensionCatalog());
    if(!env.DB)return extensionResponse(req,{ok:false,error:'DATABASE_NOT_CONFIGURED'},503);
    try{
     const d=await getState(env);
     const editorialView=publicAgenda(d.editorial,d.sync,d.revision);
     const representation=env.ACTIVE_BROADCASTS_ENABLED==='true'?projectActiveBroadcasts(editorialView,d.sync[ACTIVE_BROADCASTS_KEY]):editorialView;
     return extensionResponse(req,extensionAgenda(representation));
    }catch{return extensionResponse(req,{ok:false,error:'AGENDA_UNAVAILABLE'},503);}
   }
   // KGBlaze portal homepage is isolated from the legacy workers.dev Terminal.
   if(routed.isPortal&&(new URL(req.url).pathname==='/'||new URL(req.url).pathname==='/index.html')){
    if(req.method!=='GET'&&req.method!=='HEAD')return err(405,'METHOD_NOT_ALLOWED');
    if(!env.ASSETS)return err(503,'ASSETS_NOT_CONFIGURED');
    const htmlReq=new Request(new URL('/home.html',requestURL),{method:'GET'});
    const home=await env.ASSETS.fetch(htmlReq);
    if(!home.ok)return err(503,'HOME_ASSET_UNAVAILABLE');
    const seasonal=campaignChrome('home');
    return new Response(req.method==='HEAD'?null:seasonal?withSpecialEvent(await home.text(),'home'):home.body,{status:200,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':seasonal?'no-store':'public, max-age=300','X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin'}});
   }
   if(routed.isPortal&&dashboardPath===PARTNERSHIPS_CONTACT_PATH)return err(404,'NOT_FOUND');
   if(routed.isPortal&&(PARTNERSHIP_HERO_ASSETS.has(dashboardPath)||LIMBO_ASSET_PATHS.has(dashboardPath))){
    if(env.PARTNERSHIPS_PUBLIC_ENABLED!=='true')return err(404,'NOT_FOUND');
    if(!env.ASSETS)return err(503,'ASSETS_NOT_CONFIGURED');
    return env.ASSETS.fetch(routed.request);
   }
   if(routed.isPortal&&PARTNERSHIP_PATHS.has(dashboardPath)){
    if(env.PARTNERSHIPS_PUBLIC_ENABLED!=='true')return err(404,'NOT_FOUND');
    if(req.method!=='GET'&&req.method!=='HEAD')return err(405,'METHOD_NOT_ALLOWED');
    if(!env.ASSETS)return err(503,'ASSETS_NOT_CONFIGURED');
    const home=await env.ASSETS.fetch(new Request(new URL('/home.html',requestURL),{method:'GET'}));
    if(!home.ok)return err(503,'HOME_ASSET_UNAVAILABLE');
    const lang=timelineLocale(req);
    let audience={};
    if(env.PARTNERSHIPS_AUDIENCE_PUBLIC_ENABLED==='true'){
     const data=await readPartnershipsAudience(env);
     audience=projectPartnershipsAudience(data,{includeThirdParty:env.PARTNERSHIPS_APISH_PUBLIC_ENABLED==='true'});
    }
    const csp="default-src 'none'; script-src 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src data: 'self'; img-src data: 'self' https://i.ytimg.com; connect-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'none'";
    return new Response(req.method==='HEAD'?null:partnershipsPage(await home.text(),lang,dashboardPath,audience),{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Language':lang,'X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin','X-Robots-Tag':'noindex, nofollow','Content-Security-Policy':csp}});
   }
   if(routed.isPortal&&dashboardPath==='/privacy/')return privacyNotice(req);
   if(routed.isPortal&&dashboardPath==='/terms-of-service/')return termsOfService(req);
   if(routed.isPortal&&ABOUT_ASSET_PATHS.has(dashboardPath)){
    if(!env.ASSETS)return err(503,'ASSETS_NOT_CONFIGURED');
    return env.ASSETS.fetch(routed.request);
   }
   if(routed.isPortal&&dashboardPath===ABOUT_PATH){
    if(!['GET','HEAD'].includes(req.method))return err(405,'METHOD_NOT_ALLOWED');
    if(!env.ASSETS)return err(503,'ASSETS_NOT_CONFIGURED');
    const home=await env.ASSETS.fetch(new Request(new URL('/home.html',requestURL),{method:'GET'}));
    if(!home.ok)return err(503,'HOME_ASSET_UNAVAILABLE');
    const lang=timelineLocale(req);
    return new Response(req.method==='HEAD'?null:withSpecialEvent(aboutPage(await home.text(),lang),'header'),{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Language':lang,'X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin','Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src data: 'self'; img-src data: 'self' https://upload.wikimedia.org/wikipedia/commons/c/c6/VGen_icon.png; connect-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'none'"}});
   }
   if(routed.isPortal&&TIMELINE_ASSET_PATHS.has(dashboardPath)){
    if(!env.ASSETS)return err(503,'ASSETS_NOT_CONFIGURED');
    return env.ASSETS.fetch(routed.request);
   }
   if(routed.isPortal&&dashboardPath===TIMELINE_PATH){
    if(req.method!=='GET'&&req.method!=='HEAD')return err(405,'METHOD_NOT_ALLOWED');
    if(!env.ASSETS)return err(503,'ASSETS_NOT_CONFIGURED');
    const home=await env.ASSETS.fetch(new Request(new URL('/home.html',requestURL),{method:'GET'}));
    if(!home.ok)return err(503,'HOME_ASSET_UNAVAILABLE');
    const lang=timelineLocale(req);
    return new Response(req.method==='HEAD'?null:withSpecialEvent(timelinePage(await home.text(),lang),'header'),{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Language':lang,'X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin','Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src data: 'self'; img-src data: 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'none'"}});
   }
   if(artworkSources.has(dashboardPath))return serveArtwork(routed.request,{assets:env.ASSETS,ctx});
   if(Object.values(releaseArtwork).some(a=>(a.image===dashboardPath&&a.image.startsWith('/music-artwork/'))||a.compositePath===dashboardPath)){
    if(req.method!=='GET'&&req.method!=='HEAD')return err(405,'METHOD_NOT_ALLOWED');
    if(!env.ASSETS)return err(503,'ASSETS_NOT_CONFIGURED');
    return env.ASSETS.fetch(routed.request);
   }
   if(dashboardPath===MUSIC_TYPE_PATH){
    if(req.method!=='GET'&&req.method!=='HEAD')return err(405,'METHOD_NOT_ALLOWED');
    // Extract the existing faces once per cache miss; no duplicate font files.
    if(!env.ASSETS)return err(503,'ASSETS_NOT_CONFIGURED');
    const source=await env.ASSETS.fetch(new Request(new URL('/',requestURL),{method:'GET'}));
    if(!source.ok)return err(503,'FONT_SOURCE_UNAVAILABLE');
    const sourceHTML=await source.text();
    const fonts=(sourceHTML.match(/@font-face\{font-family:'(?:Garnett|Noto Sans JP Project)'[^}]*\}/g)||[]).join('\n').replace(/font-display:block/g,'font-display:swap');
    if(!fonts)return err(503,'FONT_SOURCE_UNAVAILABLE');
    return new Response(req.method==='HEAD'?null:fonts,{headers:{'Content-Type':'text/css; charset=utf-8','Cache-Control':'public, max-age=86400','X-Robots-Tag':'noindex, nofollow, noarchive','X-Content-Type-Options':'nosniff'}});
   }
   if(MUSIC_DATA_PATHS.has(dashboardPath)){if(req.method!=='GET'&&req.method!=='HEAD')return err(405,'METHOD_NOT_ALLOWED');const data=musicStateData(dashboardPath);return new Response(req.method==='HEAD'?null:JSON.stringify(data),{headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow, noarchive'}});}
   // Stage 38: keep the future albums/list landing in source but skip it in production.
   // 307 is deliberately temporary; preserve ?lang= and other incoming query parameters.
   if(dashboardPath==='/music'||dashboardPath==='/music/'){
    if(req.method!=='GET'&&req.method!=='HEAD')return err(405,'METHOD_NOT_ALLOWED');
    requestURL.pathname='/music/songs/';
    return new Response(null,{status:307,headers:{
     Location:requestURL.toString(),
     'Cache-Control':'no-store',
     'X-Robots-Tag':'noindex, nofollow'
    }});
   }
   if(MUSIC_LEGACY_PATHS.has(dashboardPath)){
    if(req.method!=='GET'&&req.method!=='HEAD')return err(405,'METHOD_NOT_ALLOWED');
    const legacySong=/^\/music\/(?:song\/)?([a-z0-9-]+)\/?$/.exec(dashboardPath);
    requestURL.pathname='/music/songs/'+(legacySong[1]==='butter-fly'?'butter-fly-tri':legacySong[1])+'/';
    return Response.redirect(requestURL.toString(),308);
   }
   if(/^\/music\/songs\/butter-fly\/?$/.test(dashboardPath)){if(req.method!=='GET'&&req.method!=='HEAD')return err(405,'METHOD_NOT_ALLOWED');requestURL.pathname='/music/songs/butter-fly-tri/';return Response.redirect(requestURL.toString(),308);}
   if(MUSIC_PATHS.has(dashboardPath)){
    if(req.method!=='GET'&&req.method!=='HEAD')return err(405,'METHOD_NOT_ALLOWED');
    if(!dashboardPath.endsWith('/')){requestURL.pathname+='/';return Response.redirect(requestURL.toString(),308);}
    const musicQuery=new URLSearchParams(requestURL.searchParams);const pref=(req.headers.get('Cookie')||'').match(/(?:^|;\s*)kgblaze_lang=(es|en|ja)(?:;|$)/)?.[1];if(!musicQuery.has('lang')&&pref)musicQuery.set('lang',pref);
    return new Response(req.method==='HEAD'?null:(routed.isPortal?withSpecialEvent(musicPage(dashboardPath,musicQuery),'header'):musicPage(dashboardPath,musicQuery)),{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow, noarchive','X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin','Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; connect-src 'self'; style-src 'self' 'unsafe-inline'; font-src data:; img-src 'self' data: https://i.ytimg.com https://vocalmagazine.jp https://pjselection.com https://resources.tidal.com https://cdn.tower.jp https://www.feelmee.jp https://hololive.hololivepro.com https://www.lisani.jp https://www.giantrobot.com https://www.jvcmusic.co.jp https://idolypride.jp https://straycats.co.jp https://trysail.jp https://nanonano.me https://m.media-amazon.com https://img.hmv.co.jp https://image.sofmap.com https://www.marv.jp https://www.famitsu.com https://blue.kumparan.com https://www.asmart.jp https://www.sonymusic.co.jp https://shikimori-anime.com https://fuukoi-anime.com https://static.jmusicitalia.com https://masamune-tv.com https://choucho-net.com https://is1-ssl.mzstatic.com https://go-for-launch.net https://prod-v2-assets.wmg.jp https://imgs.ototoy.jp https://uchidamaaya.jp https://gridman.net https://pbs.twimg.com https://ogre.natalie.mu https://catalog.bandainamcomusiclive.co.jp https://gf-anime.com https://columbia.jp https://bofuri.jp https://yorimoi.com https://www.pokemoncenter-online.com https://tensaiouji-anime.com https://static.qobuz.com https://ngnl.jp https://st.cdjapan.co.jp; frame-src https://www.youtube-nocookie.com; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'none'"}});
   }
   if(dashboardPath==='/dashboard/music-radar/'||dashboardPath==='/dashboard/music-radar'){
    if(req.method!=='GET'&&req.method!=='HEAD')return err(405,'METHOD_NOT_ALLOWED');
    return new Response(req.method==='HEAD'?null:MUSIC_RADAR_HTML,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow, noarchive','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"}});
   }
   if(['/dashboard/','/dashboard','/dashboard/library/'].includes(dashboardPath)){
    if(req.method!=='GET'&&req.method!=='HEAD')return err(405,'METHOD_NOT_ALLOWED');
    // Stage 22: use the reviewed V.25 adaptation as an immutable
    // Cloudflare static asset. Until it has been supplied, retain the
    // fully functional Stage 21 dashboard; never serve a partial V.25.
    let hostedHtml=null,hostedEtag=null;
    if(env.ASSETS){
     const assetUrl=new URL('/v25-web.html',routed.request.url);
     try{
      const candidate=await env.ASSETS.fetch(new Request(assetUrl,{
       method:'GET'
      }));
      if(candidate.status===200 &&
       (candidate.headers.get('Content-Type')||'').includes('text/html')){
       const html=await candidate.text();
       if(html.includes('Centro de Control Editorial')&&
          html.includes('hostedInitialize')&&
          html.includes('libraryCustom')&&
          html.includes('downloadGif')&&!html.includes('data:font/')){
         hostedHtml=html;
         hostedEtag=candidate.headers.get('ETag');
        }
      }
     }catch{/* keep stable Stage 21 fallback */}
    }
    // The editor shell is static; revalidation never caches D1 or credentials.
    if(hostedHtml&&!hostedEtag){
     const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(hostedHtml));
     hostedEtag='"v25-'+Array.from(new Uint8Array(digest).slice(0,16),b=>b.toString(16).padStart(2,'0')).join('')+'"';
    }
    const htmlHeaders={
      'Content-Type':'text/html; charset=utf-8',
      'Cache-Control':hostedEtag?'private, no-cache, must-revalidate':'no-store, no-cache, must-revalidate',
      'X-Robots-Tag':'noindex, nofollow, noarchive',
      'X-Content-Type-Options':'nosniff',
      'Referrer-Policy':'no-referrer',
      'X-Frame-Options':'DENY',
      'Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data: blob: https:; connect-src 'self'; frame-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'none'"
    };
    if(hostedEtag)htmlHeaders.ETag=hostedEtag;
    if(hostedEtag&&(req.headers.get('If-None-Match')||'').split(',').some(v=>v.trim()===hostedEtag))
     return new Response(null,{status:304,headers:htmlHeaders});
    return new Response(req.method==='HEAD'?null:hostedHtml||DASHBOARD_HTML,{
     status:200,headers:htmlHeaders
    });
   }
   const r=await handler(routed.request,env);if(r)return r;
   if(!env.ASSETS)return err(503,'ASSETS_NOT_CONFIGURED');
   const asset=await env.ASSETS.fetch(routed.request);
   // Immutable only for content-versioned built-in PNGs. Both portal and
   // original workers.dev requests route here with an unprefixed asset path.
   const assetPath=new URL(routed.request.url).pathname;
   if(asset.ok&&/^\/assets\/relight\/art\/[a-z0-9-]+-[0-9a-f]+-[0-9a-f]{8}\.png$/.test(assetPath)){
    const headers=new Headers(asset.headers);
    headers.set('Cache-Control','public, max-age=31536000, immutable');
    headers.set('X-Content-Type-Options','nosniff');
    return new Response(req.method==='HEAD'?null:asset.body,{status:asset.status,headers});
   }
   const pageURL=new URL(routed.request.url);
   const path=pageURL.pathname;
   const socialCapture=pageURL.searchParams.has('relight-og-week');
   const siteChrome=!!routed.isPortal&&!socialCapture&&pageURL.searchParams.get('embed')!=='1';
   const seasonal=siteChrome?campaignChrome('header'):null;
   if((path==='/'||path==='/index.html')&&typeof HTMLRewriter!=='undefined'&&asset.ok){
    // Share cards are server-rendered: social crawlers do not execute canvas JS.
    // No image is claimed until the current week's 1080px PNG has been uploaded.
    let image='';
    if(env.DB){
     const preview=await env.DB.prepare('SELECT week FROM terminal_preview WHERE id=1').first();
     if(preview?.week===socialPreviewMonday()){
      const u=new URL('/departures/og-semana.png','https://kgblaze.dpdns.org');
      u.searchParams.set('week',preview.week); // changes weekly for scraper image caches
      image=u.href;
     }
    }
    const url='https://kgblaze.dpdns.org/departures/';
    return new HTMLRewriter()
     .on('title',{element(el){el.setInnerContent('Salidas | KGBlaze');}})
     .on('meta[property="og:title"],meta[name="twitter:title"]',{element(el){el.setAttribute('content','Salidas | KGBlaze');}})
     .on('meta[property="og:description"]',{element(el){el.setAttribute('content','Calendario semanal de salidas del Aeropuerto Internacional de la KGBlaze.');}})
     .on('meta[property="og:image"],meta[property="og:image:secure_url"],meta[name="twitter:image"]',{element(el){el.setAttribute('content',image);}})
     .on('meta[property="og:url"]',{element(el){el.setAttribute('content',url);}})
     .on('head',{element(el){
      el.append('<meta property="og:site_name" content="KGBlaze"><meta property="og:url" content="'+url+'"><link rel="canonical" href="'+url+'"><style>'+VIEWER_CSS+'</style>'+(siteChrome?'<style>'+VIEWER_PORTAL_CSS+'</style>':'')+(seasonal?.head||''),{html:true});
     }})
     .on('body',{element(el){
       if(siteChrome){
        el.setAttribute('class','kg-portal-viewer');
        el.prepend(VIEWER_PORTAL_PREFIX,{html:true});
       }
       if(!socialCapture)el.append('<script>'+VIEWER_JS+'</script>'+(siteChrome?VIEWER_PORTAL_SUFFIX+'<script>'+VIEWER_PORTAL_SSR_JS+'</script><script>'+VIEWER_PORTAL_MENU_JS+'</script>':'')+(seasonal?.script||''),{html:true});
     }})
     .on('#waitingPanel .panel-intro',{element(el){if(siteChrome)el.after(VIEWER_PORTAL_DESC,{html:true});}})
     .on('#waitingPanel .embed-tools',{element(el){if(siteChrome)el.before(VIEWER_PORTAL_LEGEND,{html:true});}})
     .on('#sideKicker',{element(el){if(siteChrome)el.setInnerContent('Información de vuelo');}})
     .on('#flightKicker',{element(el){if(siteChrome)el.setInnerContent('Información de vuelo');}})
     .transform(asset);
   }
   return asset;
  }catch(e){console.error('Terminal Worker error:',e);return err(500,'SERVER_ERROR');}
 },
 // Cron is isolated from Preview. No writes or provider requests without
 // the independent opt-in, and no HTTP endpoint can trigger this handler.
 async scheduled(controller,env,_ctx){
  if(controller?.cron==='*/5 * * * *'&&env.PD26_SUPPORT==='true')_ctx.waitUntil(pd26IntakeCron(env).catch(()=>{}));
  if(controller?.cron===SOCIAL_PREVIEW_CRON){
   if(env.PARTNERSHIPS_CONTACT_RETENTION_ENABLED==='true'||env.PARTNERSHIPS_CONTACT_ENABLED==='true'){try{await purgePartnershipContact(env);}catch{console.warn('Partnerships contact retention unavailable');}}
   // The existing UTC 09:00 daily slot = 03:00 in Mexico City year-round.
   // Social preview and private recognition run independently; either can
   // fail without preventing the other. No Twitch polling every 5 minutes.
   await Promise.all([
    (async()=>{
     const slot=new Date(controller.scheduledTime),now=new Date();
     if(!Number.isFinite(+slot))return;
     try{if(env.PARTNERSHIPS_YOUTUBE_ENABLED==='true'||env.PARTNERSHIPS_TWITCH_ENABLED==='true'){const r=await syncPartnershipsAudience(env,{now});if(!r.ok)console.warn('Daily audience:',r.reason);}}catch{console.warn('Daily audience unavailable');}
     // Follow audience collection so the daily history can reuse its follower count.
     try{if(env.TWITCH_HISTORY_ENABLED==='true'){const r=await syncTwitchHistory(env,{now,slot});if(!r.ok)console.warn('Daily Twitch metadata:',r.reason);}}catch{console.warn('Daily Twitch metadata unavailable');}
    })(),
    (async()=>{
     if(env.PARTNERSHIPS_APISH_ENABLED!=='true')return;
     try{const status=await syncAPISHGrowth(env);if(!['ok','already_attempted'].includes(status))console.warn('Daily Twitch growth:',status);}
     catch{console.warn('Daily Twitch growth unavailable');}
    })(),
    (async()=>{
     if(env.RECOGNITION_TWITCH_RECOGNITION_ENABLED!=='true')return;
     try{
      const result=await syncDailyTwitchRecognition(env);
      if(result?.ok===false&&result.reason!=='recognition_busy_or_changed')
       console.warn('Daily Twitch recognition:',result.reason);
     }catch{console.warn('Daily Twitch recognition unavailable')}
    })(),
    (async()=>{
     try{
      const result=await generateDailySocialPreview(env,
       new Date(controller.scheduledTime));
      if(result?.ok===false&&result.reason!=='PAUSED')
       console.warn('Social preview:',result.reason);
     }catch{console.error('Social preview unavailable')}
    })()
   ]);
   return;
  }
  if(controller?.cron!=='*/5 * * * *')return;
  const slot=new Date(controller.scheduledTime);
  if(!Number.isFinite(slot.getTime()))return;
  const now=new Date();
  let sharedIds;
  if(env.YOUTUBE_SYNC_ENABLED==='true'&&env.YOUTUBE_SYNC_PAUSED!=='true'){
   try{
    const result=await runScheduledYouTubeSync(env,{now,slot,onDiscovery:ids=>{sharedIds=ids;}});
    if(slot.getUTCMinutes()===0&&sharedIds===undefined&&result?.reason!=='no_nearby_youtube_events')sharedIds=null;
    if(result?.ok===false&&result.reason!=='disabled')console.warn('YouTube sync:',result.reason);
   }catch{
    if(slot.getUTCMinutes()===0)sharedIds=null;
    console.error('YouTube sync unavailable');
   }
  }
  let twitchObservation;
  if(env.ACTIVE_BROADCASTS_ENABLED==='true'){
   try{
    const result=await syncActiveBroadcasts(env,{now,slot,sharedIds,onTwitchObservation:s=>{twitchObservation=s;}});
    if(result?.ok===false&&result.reason!=='concurrent_update')console.warn('Active broadcasts:',result.reason);
   }catch{console.warn('Active broadcast sync unavailable')}
  }
  // Independent private aggregate cache. Daily success gate and hourly error backoff in D1.
  if(slot.getUTCMinutes()===0&&slot.getUTCHours()>9&&(env.PARTNERSHIPS_YOUTUBE_ENABLED==='true'||env.PARTNERSHIPS_TWITCH_ENABLED==='true')){
   try{const r=await syncPartnershipsAudience(env,{now});if(!r.ok)console.warn('Partnerships audience:',r.reason);else for(const [provider,status] of Object.entries(r.outcome))if(!['ok','already_collected','cooldown','disabled'].includes(status))console.warn('Partnerships audience:',provider,status);}
   catch{console.warn('Partnerships audience unavailable');}
  }
  if(env.TWITCH_HISTORY_ENABLED==='true'){
   try{const r=await syncTwitchHistory(env,{now,slot,observation:twitchObservation,metadata:slot.getUTCHours()>9});if(!r.ok)console.warn('Twitch private history:',r.reason);}
   catch{console.warn('Twitch private history unavailable');}
  }
  if(env.MUSIC_RADAR_ENABLED==='true'&&slot.getUTCMinutes()===0){
   try{const result=await syncMusicRadar(env,{now,slot});if(!result.ok)console.warn('Music radar:',result.reason);}
   catch{console.warn('Music radar unavailable');}
  }
 }
};
