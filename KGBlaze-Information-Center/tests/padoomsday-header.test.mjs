import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {PADOOMSDAY_TARGET_UTC,PADOOMSDAY_HEADER_CONFIG,PADOOMSDAY_HEADER_SCRIPT,withPadoomsdayHeader,padoomsdayParts} from '../src/padoomsday-header.mjs';

const target=Date.parse(PADOOMSDAY_TARGET_UTC);
test('international target, exact days and seconds; not the regional alternative',()=>{
 assert.equal(PADOOMSDAY_TARGET_UTC,'2026-12-18T05:00:00Z');
 assert.equal(PADOOMSDAY_HEADER_CONFIG.restoreAtZero,true);
 assert.deepEqual(padoomsdayParts(target,target-172801000),[0,2,0,0,1]);
 assert.deepEqual(padoomsdayParts(target,target-1),[0,0,0,0,1]);
 assert.deepEqual(padoomsdayParts(target,target),[0,0,0,0,0]);
 assert.deepEqual(padoomsdayParts(target,target+1000),[0,0,0,0,0]);
});
test('HTML augmentation is idempotent; fragment and HEAD stay unchanged',()=>{
 const html='<html><head></head><body><header>original</header></body></html>';
 const result=withPadoomsdayHeader(html);
 assert.match(result,/<style id="kg-padoom-header-style">/);
 assert.match(result,/<script id="kg-padoom-header-runtime">/);
 assert.ok(result.includes('<header>original</header>'));
 assert.equal(withPadoomsdayHeader(result),result);
 assert.equal(withPadoomsdayHeader('<article>fragment</article>'),'<article>fragment</article>');
 assert.equal(withPadoomsdayHeader(null),null);
 assert.doesNotThrow(()=>new vm.Script(PADOOMSDAY_HEADER_SCRIPT.replace(/^<script[^>]*>|<\/script>$/g,'')));
});
class Element {
 constructor(){this.attrs=new Map();this.children=[];this.parent=null;this.textContent='';this.lang='es';}
 setAttribute(k,v){this.attrs.set(k,v)}
 getAttribute(k){return this.attrs.get(k)}
 removeAttribute(k){this.attrs.delete(k)}
 append(...nodes){for(const n of nodes){n.parent=this;this.children.push(n)}}
 insertBefore(n,b){n.parent=this;this.children.splice(this.children.indexOf(b),0,n)}
 remove(){if(this.parent)this.parent.children=this.parent.children.filter(n=>n!==this)}
 closest(){return null}
}
function simulate({now=target-10000,missingTrigger=false}={}){
 const root=new Element(),header=new Element(),brand=new Element(),langs=new Element(),trigger=new Element();
 header.append(brand,langs);
 header.querySelector=s=>s.includes('.shell')?null:s.includes('.right')?langs:s.includes('.brand')?brand:null;
 let timer=null,observer=null,current=now,cleared=false;
 const document={documentElement:root,querySelector:s=>s.startsWith('header')?header:missingTrigger?null:trigger,createElement:()=>new Element(),addEventListener(){},removeEventListener(){}};
 class Observer{constructor(cb){observer=cb}observe(){}disconnect(){}}
 const ctx={document,window:{addEventListener(){},removeEventListener(){}},Date:{parse:Date.parse,now:()=>current},MutationObserver:Observer,setInterval:fn=>{timer=fn;return 1},clearInterval:()=>{cleared=true}};
 new vm.Script(PADOOMSDAY_HEADER_SCRIPT.replace(/^<script[^>]*>|<\/script>$/g,'')).runInNewContext(ctx);
 return {root,header,trigger,localize:()=>observer(),tick:n=>{current=n;timer?.()},isCleared:()=>cleared};
}
test('runtime adds only the clock, localizes and restores original navigation at zero',()=>{
 const s=simulate();
 assert.equal(s.root.getAttribute('data-kg-padoom'),'');
 assert.equal(s.header.children.length,3);
 assert.equal(s.trigger.getAttribute('data-kg-padoom-trigger'),'');
 const clock=s.header.children[1];
 assert.equal(clock.getAttribute('role'),'timer');
 assert.equal(clock.getAttribute('aria-live'),'off');
 assert.equal(clock.children[8].children[0].textContent,'10');
 s.root.lang='ja';s.localize();
 assert.equal(clock.children[0].children[1].textContent,'月');
 s.tick(target-1000);
 assert.equal(clock.children[8].children[0].textContent,'01');
 s.tick(target);
 assert.equal(s.root.getAttribute('data-kg-padoom'),undefined);
 assert.equal(s.header.children.length,2);
 assert.equal(s.trigger.getAttribute('data-kg-padoom-trigger'),undefined);
 assert.equal(s.isCleared(),true);
});
test('fail closed: no menu trigger or expired clock means unchanged header',()=>{
 for(const options of [{missingTrigger:true},{now:target},{now:target+1}]){
  const s=simulate(options);
  assert.equal(s.header.children.length,2);
  assert.equal(s.root.getAttribute('data-kg-padoom'),undefined);
 }
});
test('integration calls only About, Timeline, music HTML and nonembedded departures',()=>{
 const worker=readFileSync(new URL('../src/worker.mjs',import.meta.url),'utf8');
 assert.match(worker,/withPadoomsdayHeader\(aboutPage\(/);
 assert.match(worker,/withPadoomsdayHeader\(timelinePage\(/);
 assert.match(worker,/routed\.isPortal\?withPadoomsdayHeader\(musicPage\(/);
 assert.match(worker,/siteChrome=!!routed\.isPortal&&!socialCapture&&pageURL\.searchParams\.get\('embed'\)!=='1'/);
 assert.match(worker,/VIEWER_PORTAL_MENU_JS\+'<\/script>'\+PADOOMSDAY_HEADER_SCRIPT/);
 assert.doesNotMatch(worker,/withPadoomsdayHeader\(partnershipsPage\(/);
 assert.doesNotMatch(worker,/withPadoomsdayHeader\(await home\.text/);
});
