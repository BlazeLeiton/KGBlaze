// Future reviewed Twitch client only; not part of the frozen extension ZIP.
import {SCHEMA,THEMES} from './special-events.mjs';
export function noticeFromSnapshot(snapshot,lang='es',now=Date.now()){
 const c=snapshot?.schema===SCHEMA?snapshot.campaign:null;
 if(!c||!Object.hasOwn(THEMES,c.theme)||!Number.isFinite(Date.parse(c.startsAt))||!Number.isFinite(Date.parse(c.endsAt))||now<Date.parse(c.startsAt)||now>=Date.parse(c.endsAt))return null;
 const text=c.message?.[lang]||c.message?.es;
 return typeof text==='string'&&text.length>0&&text.length<=120?text:null;
}
