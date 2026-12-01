import test from 'node:test';
import assert from 'node:assert/strict';
import {extensionAgenda,extensionCatalog,extensionResponse,resolveExtensionStatus} from '../src/twitch-extension-public.mjs';
import {routePortalRequest} from '../src/portal-route.mjs';
const now=new Date('2026-11-30T20:00:00Z');
const origin='https://vyqbg6furb7yhf8ok7hg942yf00scg.ext-twitch.tv';
const base='https://kgblaze.dpdns.org/extensions/terminal/v1/';
const event={id:'1',day:'2026-11-30',time:'14:00',title:'Test',status:'A TIEMPO',platforms:['tw'],origin:'manual',logoData:'SECRET'};
test('projection limits data, preserves weeks and statuses',()=>{
 const a=extensionAgenda({events:[event],sync:{'1':{twitch:{status:'live',verified:true,matchConfirmed:true,checkedAt:now.toISOString(),token:'SECRET'}}},hiatusWeeks:{'2026-12-07':true}},now);
 assert.equal(a.weeks.length,5);assert.equal(a.weeks[0].events[0].status,'EN VIVO');assert.equal(a.weeks[1].events.length,7);assert.doesNotMatch(JSON.stringify(a),/SECRET|token|logoData|sync/);
 assert.equal(resolveExtensionStatus({...event,status:'CANCELADO'},{},now.getTime()),'CANCELADO');
});
test('catalog only public metadata and local artwork',()=>{
 const c=extensionCatalog();assert.ok(c.items.length>10);
 assert.doesNotMatch(JSON.stringify(c),/videoId|https:\/\/|lyricsReference|adaptationCredit/);
 assert.ok(c.items.every(s=>s.versions.length&&(!s.artwork||s.artwork.startsWith('/music-artwork/'))));
});
test('exact read-only routes and narrow CORS',()=>{
 for(const name of ['agenda','catalog']){
  const req=new Request(base+name,{headers:{Origin:origin}});
  assert.equal(routePortalRequest(req).isPortal,true);
  assert.equal(extensionResponse(req,{}).headers.get('Access-Control-Allow-Origin'),origin);
  assert.equal(extensionResponse(new Request(base+name,{headers:{Origin:'https://example.com'}}),{}).headers.get('Access-Control-Allow-Origin'),null);
  assert.equal(routePortalRequest(new Request(base+name,{method:'POST'})).response.status,405);
 }
 assert.equal(routePortalRequest(new Request(base+'admin')).response.status,404);
});
