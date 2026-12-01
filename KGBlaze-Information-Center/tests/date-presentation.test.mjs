import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext,Script} from 'node:vm';
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
const source=['public/index.html','public/v25-web.html','public/assets/home-departure-state.js'].map(read);
const block=s=>s.match(/\/\* KG DATE PRESENTATION V1[^]*?\/\* END KG DATE PRESENTATION V1 \*\//)[0];
const context={};runInNewContext(block(source[0]),context);
const {kgDateLabel:date,kgWeekLabel:week,kgDepartureClock:clock}=context;
test('portable date presentation remains identical in viewer, editor and Home',()=>{for(const s of source)assert.equal(block(s),block(source[0]));});
test('calendar labels respect ES EN JP order and precision',()=>{
 assert.equal(date('2026-12-02','es'),'02/12');
 assert.equal(date('2026-12-02','en'),'12/02');
 assert.equal(date('2026-12-02','ja'),'12月2日');
 assert.equal(date('2026-12-02','ja','full'),'2026年12月2日');
 assert.equal(date('2026-12-02','ja','short'),'2026年12月2日');
 assert.equal(date('2026-12-02','en','numeric'),'12/02/2026');
 assert.equal(date('2026-12-02','es','full'),'2 de diciembre de 2026');
 assert.equal(date('2026-12-02','en','full'),'December 2, 2026');
 assert.equal(date('2026-02-30'),'');
 assert.equal(week('2026-12-28','es'),'28 de diciembre de 2026 – 3 de enero de 2027');
 assert.equal(week('2026-12-28','en'),'December 28, 2026 – January 3, 2027');
 assert.equal(week('2026-12-28','ja'),'2026年12月28日〜2027年1月3日');
});
test('reference appears only where date or time changes, including DST',()=>{
 const e={day:'2026-12-02',time:'19:00'};
 for(const zone of ['America/Mexico_City','America/Guatemala']){const c=clock(e,zone);assert.equal(c.timeDiff,false);assert.equal(c.dateDiff,false);}
 const tokyo=clock(e,'Asia/Tokyo');assert.equal(tokyo.day,'2026-12-03');assert.equal(tokyo.time,'10:00');assert.equal(tokyo.sourceTime,'19:00');assert.equal(tokyo.dateDiff,true);
 const cabo=clock(e,'America/Mazatlan');assert.equal(cabo.time,'18:00');assert.equal(cabo.dateDiff,false);
 assert.equal(clock(e,'America/New_York').time,'20:00');
 assert.equal(clock({day:'2026-07-02',time:'19:00'},'America/New_York').time,'21:00');
 const rest=clock({day:'2026-12-02',time:''},'Asia/Tokyo');assert.equal(rest.day,'2026-12-02');assert.equal(rest.time,'');assert.equal(rest.dateDiff,false);
});
test('viewer and editor scripts remain syntactically valid',()=>{for(const html of source.slice(0,2))for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))new Script(m[1]);});
