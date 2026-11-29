import {partnershipContactReady,validatePartnershipContact,receivePartnershipContact} from './partnerships-contact.mjs';
export const PARTNERSHIPS_HOST='kgblaze.dpdns.org',PARTNERSHIPS_CONTACT_PATH='/partnerships/api/contact',TURNSTILE_ACTION='partnerships_contact';
const ORIGIN='https://'+PARTNERSHIPS_HOST,MAX_BYTES=24000;
const reply=(status,body)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'}});
export function contactAvailable(env){return env.PARTNERSHIPS_PUBLIC_ENABLED==='true'&&partnershipContactReady(env)&&typeof env.TURNSTILE_SITE_KEY==='string'&&/^[A-Za-z0-9_-]{1,200}$/.test(env.TURNSTILE_SITE_KEY)&&typeof env.TURNSTILE_SECRET_KEY==='string'&&env.TURNSTILE_SECRET_KEY.length>0;}
export async function verifyPartnershipTurnstile(env,token,{fetchImpl=fetch}={}){
 if(typeof token!=='string'||token.length===0||token.length>2048||typeof env.TURNSTILE_SECRET_KEY!=='string'||!env.TURNSTILE_SECRET_KEY)return false;
 try{
  const r=await fetchImpl('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',redirect:'manual',headers:{'Content-Type':'application/json'},body:JSON.stringify({secret:env.TURNSTILE_SECRET_KEY,response:token})});
  if(!r.ok)return false;const v=await r.json();
  return v?.success===true&&v.hostname===PARTNERSHIPS_HOST&&v.action===TURNSTILE_ACTION;
 }catch{return false;}
}
async function boundedJSON(req){
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('Content-Type')||''))return null;
 const length=req.headers.get('Content-Length');if(length!==null&&(!/^\d+$/.test(length)||Number(length)>MAX_BYTES))return null;
 if(!req.body)return null;
 const reader=req.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});let bytes=0,s='';
 try{while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>MAX_BYTES){await reader.cancel();return null;}s+=decoder.decode(value,{stream:true});}s+=decoder.decode();return JSON.parse(s);}catch{return null;}finally{reader.releaseLock();}
}
export async function handlePartnershipContact(req,env,{fetchImpl=fetch,now=new Date()}={}){
 const url=new URL(req.url);
 if(url.origin!==ORIGIN||url.pathname!==PARTNERSHIPS_CONTACT_PATH||env.PARTNERSHIPS_PUBLIC_ENABLED!=='true')return reply(404,{ok:false,reason:'not_found'});
 if(req.method!=='POST')return reply(405,{ok:false,reason:'method_not_allowed'});
 if(!contactAvailable(env))return reply(503,{ok:false,reason:'contact_unavailable'});
 if(req.headers.get('Origin')!==ORIGIN)return reply(403,{ok:false,reason:'origin_not_allowed'});
 const d=await boundedJSON(req);if(!validatePartnershipContact(d).ok)return reply(400,{ok:false,reason:'invalid_form'});
 if(!await verifyPartnershipTurnstile(env,d.token,{fetchImpl}))return reply(403,{ok:false,reason:'verification_required'});
 const result=await receivePartnershipContact(env,d,{now,verified:true});
 return result.ok?reply(200,{ok:true,reference:result.id}):reply(result.status,{ok:false,reason:result.reason});
}
