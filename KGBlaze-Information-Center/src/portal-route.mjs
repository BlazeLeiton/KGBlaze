/**
 * Expose the public Terminal under https://kgblaze.dpdns.org/departures/
 * without changing the existing workers.dev host or private editor.
 *
 * The viewer currently requests root /api/public; keep a public-only alias
 * for compatibility. /departures/api/public is the canonical API path.
 */
import {LIMBO_ASSET_PATHS} from './partnerships-limbo.mjs';
import {PARTNERSHIP_PATHS,PARTNERSHIP_HERO_ASSETS} from './partnerships-page.mjs';
import {PARTNERSHIPS_CONTACT_PATH} from './partnerships-http.mjs';
import {TIMELINE_PATH} from './timeline-page.mjs';
import {ABOUT_PATH,ABOUT_ASSET_PATHS} from './about-page.mjs';
import {TIMELINE_ASSET_PATHS} from './timeline-media.mjs';
import {artworkSources,releaseArtwork} from './music-artwork.mjs';
import {MUSIC_PATHS,MUSIC_LEGACY_PATHS,MUSIC_DATA_PATHS,MUSIC_TYPE_PATH} from './music-page.mjs';
import {EXTENSION_PATHS} from './twitch-extension-public.mjs';
import {SPECIAL_EVENT_PATH} from './special-events.mjs';
export const PORTAL_HOST='kgblaze.dpdns.org';
const error=(status,code)=>new Response(JSON.stringify({ok:false,error:code}),{
 status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}
});
export function routePortalRequest(request){
 const url=new URL(request.url);
 if(url.hostname!==PORTAL_HOST)return {request,isPortal:false};
 // Stage 43 CP24: fan login was an unrequested detour. Keep former URLs
 // permanently closed while owner-only Helix subscription reads continue.
 if(url.pathname===PARTNERSHIPS_CONTACT_PATH||url.pathname==='/twitch/member/callback'||
    url.pathname.startsWith('/departures/api/recognition/twitch/'))
  return {response:error(404,'NOT_FOUND')};
 // Only the dashboard's existing token-protected admin publish endpoints
 // may write on the custom domain. No public endpoint is made writable.
 const methods={
  '/departures/api/admin/partnerships/contact':['GET','POST'],
  '/departures/api/admin/publish':['POST'],
  '/departures/api/admin/partnerships/audience':['GET','POST'],
  '/departures/api/admin/partnerships/twitch-eventsub':['GET','POST'],
  '/departures/api/admin/partnerships/twitch-history':['GET','POST'],
  '/departures/api/admin/preview':['POST'],
  '/departures/api/admin/snapshot':['GET','HEAD'],
  '/departures/api/admin/sync':['GET','HEAD'],
  // Historical OAuth callback from October. No other root endpoint is opened.
  '/twitch/oauth/callback':['GET'],
  '/departures/api/admin/recognition/twitch/start':['POST'],
  '/departures/api/admin/recognition/twitch/status':['GET'],
  '/departures/api/admin/recognition/twitch/refresh':['POST'],
  '/departures/api/admin/recognition/twitch/subscription-summary':['GET'],
  '/departures/api/admin/recognition/twitch/check-subscribers':['POST'],
  '/departures/api/admin/recognition/twitch/sync-status-cache':['POST'],
  '/departures/api/admin/recognition/twitch/disconnect':['POST'],
  '/departures/api/admin/recognition/twitch/members/status':['GET'],
  '/departures/api/admin/recognition/twitch/members/sync':['POST'],
  '/departures/api/admin/recognition/twitch/members/consent':['POST']
 };
 const allowed=methods[url.pathname];
 if(allowed?!allowed.includes(request.method):request.method!=='GET'&&request.method!=='HEAD')
  return {response:error(405,'METHOD_NOT_ALLOWED')};
 // Optional short alias, routed back into the same Terminal surface.
 if(url.pathname==='/dashboard'||url.pathname==='/dashboard/'||
    url.pathname==='/departures/dashboard'){
  url.pathname='/departures/dashboard/';
  return {response:Response.redirect(url.toString(),308)};
 }
 if(['/dashboard/library','/dashboard/library/',
      '/departures/dashboard/library'].includes(url.pathname)){
  url.pathname='/departures/dashboard/library/';
  return {response:Response.redirect(url.toString(),308)};
 }
 // Provisional legal pages are direct, read-only public routes.
 if(url.pathname==='/privacy'||url.pathname==='/privacy-notice'||url.pathname==='/privacy-notice/'){
  url.pathname='/privacy/';
  return {response:new Response(null,{status:307,headers:{Location:url.toString(),'Cache-Control':'no-store'}})};
 }
 if(url.pathname==='/terms-of-service'||url.pathname==='/tos'||url.pathname==='/tos/'){
  url.pathname='/terms-of-service/';
  return {response:new Response(null,{status:307,headers:{Location:url.toString(),'Cache-Control':'no-store'}})};
 }
 if(!url.pathname.endsWith('/')&&PARTNERSHIP_PATHS.has(url.pathname+'/')){
  url.pathname+='/';return {response:new Response(null,{status:308,headers:{Location:url.toString(),'Cache-Control':'no-store'}})};
 }
 if(PARTNERSHIP_PATHS.has(url.pathname)||PARTNERSHIP_HERO_ASSETS.has(url.pathname)||LIMBO_ASSET_PATHS.has(url.pathname))return {request,isPortal:true};
 if(url.pathname===SPECIAL_EVENT_PATH||EXTENSION_PATHS.has(url.pathname))return {request,isPortal:true};
 if(url.pathname==='/privacy/'||url.pathname==='/terms-of-service/')return {request,isPortal:true};
 if(url.pathname===ABOUT_PATH.slice(0,-1)){url.pathname=ABOUT_PATH;return {response:Response.redirect(url.toString(),308)};}
 if(url.pathname===ABOUT_PATH||ABOUT_ASSET_PATHS.has(url.pathname))return {request,isPortal:true};
 if(url.pathname===TIMELINE_PATH.slice(0,-1)){url.pathname=TIMELINE_PATH;return {response:Response.redirect(url.toString(),308)};}
 if(TIMELINE_ASSET_PATHS.has(url.pathname))return {request,isPortal:true};
 if(url.pathname===TIMELINE_PATH)return {request,isPortal:true};
 // The portal root is the new KGBlaze home; the existing Terminal stays at /departures/.
 if(url.pathname==='/'||url.pathname==='/index.html')return {request,isPortal:true};
 if(url.pathname==='/departures'){
  url.pathname='/departures/';
  return {response:Response.redirect(url.toString(),308)};
 }
 // Temporary public-only compatibility for the viewer's absolute API fetch.
 // Deny all unlisted root API paths, particularly /api/admin/*.
 if(['/api/public','/api/health','/og-semana.png','/agenda_publica.json'].includes(url.pathname))
  return {request,isPortal:true};
 // OAuth provider redirect is unauthenticated but bound to a single-use hashed state.
 // Only the Worker handler can redeem it; raw API aliases remain blocked.
 if(url.pathname==='/twitch/oauth/callback')
  return {request,isPortal:true};
 // Historical public Butter-Fly URL is an exact read-only redirect to the tri edition.
 if(/^\/music\/songs\/butter-fly\/?$/.test(url.pathname)){url.pathname='/music/songs/butter-fly-tri/';return {response:Response.redirect(url.toString(),308)};}
 // Unlisted public Music pages, read-only; no new admin or API aliases.
 if(MUSIC_PATHS.has(url.pathname)||MUSIC_LEGACY_PATHS.has(url.pathname)||MUSIC_DATA_PATHS.has(url.pathname)||url.pathname===MUSIC_TYPE_PATH||artworkSources.has(url.pathname)||Object.values(releaseArtwork).some(a=>(a.image===url.pathname&&a.image.startsWith('/music-artwork/'))||a.compositePath===url.pathname))return {request,isPortal:true};
 if(!url.pathname.startsWith('/departures/'))
  return {response:error(404,'NOT_FOUND')};
 const internalPath=url.pathname.slice('/departures'.length);
 // Restricted admin routes still pass through the Worker's existing
 // Authorization: Bearer ADMIN_TOKEN, revision CAS, and audit logging.
 // The unprefixed /api/admin/* remains inaccessible on this host.
 const publicAPI=['/api/public','/api/health','/api/public/twitch-box-art',
  '/api/public/recognition'];
 const adminAPI=['/api/admin/snapshot','/api/admin/sync','/api/admin/publish','/api/admin/preview',
  '/api/admin/recognition/twitch/start','/api/admin/recognition/twitch/status',
  '/api/admin/recognition/twitch/refresh',
  '/api/admin/recognition/twitch/subscription-summary',
  '/api/admin/recognition/twitch/check-subscribers',
  '/api/admin/recognition/twitch/sync-status-cache',
  '/api/admin/recognition/twitch/disconnect',
  '/api/admin/recognition/twitch/members/status',
  '/api/admin/recognition/twitch/members/sync',
  '/api/admin/recognition/twitch/members/consent','/api/admin/music-radar','/api/admin/partnerships/audience',
  '/api/admin/partnerships/twitch-eventsub','/api/admin/partnerships/twitch-history','/api/admin/partnerships/contact'];
 if(internalPath.startsWith('/api')&&!publicAPI.includes(internalPath)&&
    !adminAPI.includes(internalPath))
  return {response:error(404,'NOT_FOUND')};
 url.pathname=internalPath;
 return {request:new Request(url.toString(),request),isPortal:true};
}
