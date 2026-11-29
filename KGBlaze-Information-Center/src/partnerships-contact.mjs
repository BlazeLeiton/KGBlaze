// Staged contact receiver. No public route until sender, recipient and anti-bot verification are ready.
const DAY=86400000,TTL=90*DAY,LIMIT=30;
const fail=(status,reason)=>({ok:false,status,reason});
const clean=(v,max,min=1)=>typeof v==='string'&&v.trim().length>=min&&v.trim().length<=max&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(v)?v.trim():null;
const mailbox=v=>typeof v==='string'&&v.length<=254&&/^[^<>\s@,;"]+@[^<>\s@,;"]+\.[^<>\s@,;"]+$/.test(v);
const types=['Integración de marca','Interpretación artística','Producción de contenido','Eventos y experiencias','Proyecto especial','Alianza a largo plazo','Otra propuesta'];
export function validatePartnershipContact(d){
 if(!d||typeof d!=='object'||Array.isArray(d)||d.consent!==true)return fail(400,'invalid_form');
 const name=clean(d.name,100),organisation=clean(d.organisation??'',150,0),email=clean(d.email,254),message=clean(d.message,4000);
 if(!name||organisation===null||!mailbox(email)||!message||!Number.isInteger(d.type)||d.type<0||d.type>6||!['es','en','ja'].includes(d.locale)||(d.website!==undefined&&d.website!==''))return fail(400,'invalid_form');
 return {ok:true,data:{name,organisation,email,type:d.type,message,locale:d.locale}};
}
async function ensure(db){
 await db.prepare("CREATE TABLE IF NOT EXISTS partnerships_contact_inbox (id TEXT PRIMARY KEY, received_ms INTEGER NOT NULL, name TEXT NOT NULL, organisation TEXT NOT NULL, email TEXT NOT NULL, proposal_type INTEGER NOT NULL, message TEXT NOT NULL, locale TEXT NOT NULL, delivery TEXT NOT NULL DEFAULT 'pending')").run();
 await db.prepare("CREATE TABLE IF NOT EXISTS partnerships_contact_daily (day_ms INTEGER PRIMARY KEY, count INTEGER NOT NULL)").run();
}
export async function purgePartnershipContact(env,{now=new Date()}={}){
 if(!env.DB||!Number.isFinite(+now))return;
 await ensure(env.DB);
 await env.DB.prepare("DELETE FROM partnerships_contact_inbox WHERE received_ms<?").bind(+now-TTL).run();
 await env.DB.prepare("DELETE FROM partnerships_contact_daily WHERE day_ms<?").bind(Math.floor(+now/DAY)*DAY-DAY).run();
}
const mailReady=env=>Boolean(env.DB&&typeof env.PARTNERSHIPS_EMAIL?.send==='function'&&mailbox(env.PARTNERSHIPS_EMAIL_FROM)&&mailbox(env.PARTNERSHIPS_EMAIL_TO));
export const partnershipContactReady=env=>env.PARTNERSHIPS_CONTACT_ENABLED==='true'&&mailReady(env);
// Owner-only delivery smoke. No visitor data, supplied addresses or public gate override.
export async function testPartnershipContactEmail(env,{now=new Date()}={}){
 if(!mailReady(env)||!Number.isFinite(+now))return fail(503,'contact_unavailable');
 const day=Math.floor(+now/DAY)*DAY;
 try{
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS partnerships_contact_test (slot INTEGER PRIMARY KEY CHECK(slot=1), attempted_ms INTEGER NOT NULL)").run();
  await env.DB.prepare("INSERT OR IGNORE INTO partnerships_contact_test(slot,attempted_ms) VALUES (1,0)").run();
  const claim=await env.DB.prepare("UPDATE partnerships_contact_test SET attempted_ms=? WHERE slot=1 AND attempted_ms<?").bind(+now,day).run();
  if(claim.meta?.changes!==1)return fail(429,'already_attempted');
 }catch{return fail(503,'contact_unavailable');}
 try{
  const result=await env.PARTNERSHIPS_EMAIL.send({from:env.PARTNERSHIPS_EMAIL_FROM,to:env.PARTNERSHIPS_EMAIL_TO,subject:'[KGBlaze Partnerships] Prueba técnica de recepción',text:'Prueba controlada de Email Sending de KGBlaze Partnerships. No es una propuesta real. Fecha UTC: '+now.toISOString()});
  return result&&typeof result.messageId==='string'&&result.messageId?{ok:true,delivery:'accepted'}:fail(503,'delivery_unconfirmed');
 }catch{return fail(503,'delivery_failed');}
}
export async function receivePartnershipContact(env,d,{now=new Date(),verified=false}={}){
 if(!partnershipContactReady(env)||!Number.isFinite(+now))return fail(503,'contact_unavailable');
 if(!verified)return fail(403,'verification_required');
 const v=validatePartnershipContact(d);if(!v.ok)return v;
 const day=Math.floor(+now/DAY)*DAY,id=crypto.randomUUID(),a=v.data;
 try{
  await purgePartnershipContact(env,{now});
  await env.DB.prepare("INSERT OR IGNORE INTO partnerships_contact_daily(day_ms,count) VALUES (?,0)").bind(day).run();
  const claim=await env.DB.prepare("UPDATE partnerships_contact_daily SET count=count+1 WHERE day_ms=? AND count<?").bind(day,LIMIT).run();
  if(claim.meta?.changes!==1)return fail(429,'daily_limit');
  await env.DB.prepare("INSERT INTO partnerships_contact_inbox(id,received_ms,name,organisation,email,proposal_type,message,locale) VALUES (?,?,?,?,?,?,?,?)").bind(id,+now,a.name,a.organisation,a.email,a.type,a.message,a.locale).run();
 }catch{return fail(503,'contact_unavailable');}
 // Only the fixed verified owner address is a recipient. The submitted address is Reply-To only.
 let delivery='pending';
 try{
  await env.PARTNERSHIPS_EMAIL.send({from:env.PARTNERSHIPS_EMAIL_FROM,to:env.PARTNERSHIPS_EMAIL_TO,replyTo:a.email,subject:'[KGBlaze Partnerships] '+types[a.type],text:['Nueva propuesta de colaboración','Referencia: '+id,'Fecha UTC: '+now.toISOString(),'Nombre: '+a.name,'Organización: '+(a.organisation||'—'),'Correo: '+a.email,'Tipo: '+types[a.type],'Idioma: '+a.locale,'','Mensaje:',a.message].join('\n')});
  delivery='accepted';
 }catch{delivery='failed';}
 try{await env.DB.prepare("UPDATE partnerships_contact_inbox SET delivery=? WHERE id=?").bind(delivery,id).run();}catch{}
 // A proposal is safely received once persisted; email acceptance is not proof of final delivery.
 return {ok:true,id,delivery};
}
export async function readPartnershipContactInbox(env,{now=new Date()}={}){
 if(!env.DB||!Number.isFinite(+now))return fail(503,'contact_unavailable');
 try{const r=await env.DB.prepare("SELECT id,received_ms,name,organisation,email,proposal_type,message,locale,delivery FROM partnerships_contact_inbox WHERE received_ms>=? ORDER BY received_ms DESC LIMIT 100").bind(+now-TTL).all();return {ok:true,private:true,items:r.results||[]};}catch{return fail(503,'contact_unavailable');}
}
export async function deletePartnershipContact(env,id){
 if(!env.DB||typeof id!=='string'||!/^[-a-f0-9]{36}$/.test(id))return fail(400,'invalid_id');
 try{const r=await env.DB.prepare("DELETE FROM partnerships_contact_inbox WHERE id=?").bind(id).run();return {ok:true,deleted:r.meta?.changes===1};}catch{return fail(503,'contact_unavailable');}
}
