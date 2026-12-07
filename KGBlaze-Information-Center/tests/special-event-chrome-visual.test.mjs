import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {spawn,spawnSync} from 'node:child_process';
import {withSpecialEvent} from '../src/special-event-chrome.mjs';
import {PADOOMSDAY} from '../src/special-events.mjs';
import {musicPage} from '../src/music-page.mjs';
import {VIEWER_PORTAL_CSS} from '../src/viewer-portal-chrome.mjs';
import {VIEWER_PORTAL_PREFIX} from '../src/viewer-portal-ssr.mjs';
const now=Date.parse('2026-12-07T00:00:00Z'),target=Date.parse(PADOOMSDAY.targetAt);
const home=readFileSync(new URL('../public/home.html',import.meta.url),'utf8');
const styles=home.match(/<style>[\s\S]*?<\/style>/)[0];
const header=home.match(/<header>[\s\S]*?<\/header>/)[0];
const trigger=home.match(/<button class="menu-trigger"[\s\S]*?<\/button>/)[0];
const overlay=home.match(/<div class="overlay"[\s\S]*?<\/nav><\/div>/)[0];
const drawerHandler=home.slice(home.indexOf("const overlay=document.getElementById('menu-overlay')"),home.indexOf("const videoId=/"));
const intro=home.match(/<div class="intro">[\s\S]*?<\/button><\/div>/)[0];
const music=musicPage('/music/songs/',new URLSearchParams({lang:'es'}));
const musicStyle=music.match(/<style>[\s\S]*?<\/style>/)[0];
const musicHeader=music.match(/<header class="header">[\s\S]*?<\/header>/)[0];
const musicTrigger=music.match(/<button type="button" class="site-menu-trigger"[\s\S]*?<\/button>/)[0];
const shapes={
 home:{body:'',css:styles,markup:header+'<main><section class="hero"><div class="hero-inner">'+intro+'<div class="media-grid"><div>Terminal A</div><div>Terminal B</div></div></div></section></main>'},
 about:{body:'kg-about',css:styles,markup:header+'<main>'+trigger+'</main>'},
 timeline:{body:'kg-timeline',css:styles,markup:header+'<main><section class="journey-hero">'+trigger+'</section></main>'},
 music:{body:'',css:musicStyle,markup:musicHeader+'<main class="shell"><section class="hero">'+musicTrigger+'</section></main>'},
 departures:{body:'kg-portal-viewer',css:'<style>'+VIEWER_PORTAL_CSS+'</style>',markup:VIEWER_PORTAL_PREFIX}
};
function fixture(kind){
 const s=shapes[kind];
 const drawer=['home','about','timeline'].includes(kind)?overlay+'<script>'+drawerHandler+'</script>':'';
 const html='<!doctype html><html lang="es"><head><meta name="viewport" content="width=device-width, initial-scale=1">'+s.css+'<script>window.qaNow='+now+';Date.now=()=>window.qaNow;window.qaAudio={fetches:0,decodes:0,sources:[],closed:false};window.fetch=()=>{window.qaAudio.fetches++;return Promise.resolve({ok:true,arrayBuffer:()=>Promise.resolve(new ArrayBuffer(8))})};window.AudioContext=class{constructor(){this.state="suspended";this.currentTime=10;this.destination={}}resume(){this.state="running";return Promise.resolve()}createGain(){return {gain:{value:0},connect(){}}}decodeAudioData(){window.qaAudio.decodes++;return Promise.resolve({duration:1.996803})}createBufferSource(){const s={playbackRate:{value:1},connect(){},disconnect(){},start(when,offset){this.when=when;this.offset=offset;this.started=true},stop(){this.stopped=true}};window.qaAudio.sources.push(s);return s}close(){this.state="closed";window.qaAudio.closed=true;return Promise.resolve()}};</script></head><body class="'+s.body+'">'+s.markup+drawer+'</body></html>';
 return withSpecialEvent(html,kind==='home'?'home':'header',now);
}
test('Chromium seasonal chrome: real header markup, narrow layouts, locale and rollback',{timeout:120000},async t=>{
 const chrome=[process.env.CHROME_BIN,'google-chrome','google-chrome-stable','chromium','chromium-browser'].filter(Boolean).find(x=>spawnSync(x,['--version'],{timeout:2500}).status===0);
 if(!chrome){t.skip('Chromium unavailable');return}
 const cases=Object.keys(shapes).flatMap(kind=>[320,375,480,760,761,1000,1151,1200,1440,1920].map(width=>({kind,width})));
 const root='<!doctype html><html><head><meta charset="utf-8"></head><body>'+cases.map(({kind,width})=>'<iframe data-kind="'+kind+'" data-width="'+width+'" style="display:block;border:0;width:'+width+'px;height:400px" src="/'+kind+'"></iframe>').join('')+'<script>window.addEventListener("load",async()=>{const results=[];for(const f of document.querySelectorAll("iframe")){try{const d=f.contentDocument,w=f.contentWindow,kind=f.dataset.kind,width=+f.dataset.width;const q=s=>d.querySelector(s),rect=e=>e.getBoundingClientRect();const clock=q(".kg-special-clock-clock"),header=q("[data-kg-special-header]"),brand=q("header .brand,header .kg-site-logo"),langs=q("header .langs,header .kg-site-langs");if(!clock||!header||!brand||!langs)throw Error("not mounted");const a=rect(clock),b=rect(brand),l=rect(langs),h=rect(header);let noOverlap=kind==="home"?a.left>=-1&&a.right<=w.innerWidth+1:b.right<=a.left+1&&a.right<=l.left+1;const center=kind==="home"||width<=760||Math.abs((a.left+a.right)/2-(h.left+h.right)/2)<3;const nav=header.querySelector("nav:not(.langs):not(.kg-site-langs)");let navOK=true;if(kind!=="home"&&width>760){navOK=!!nav&&w.getComputedStyle(nav).display!=="none";for(const link of nav.querySelectorAll("a")){const r=rect(link);navOK=navOK&&r.width>0&&r.height>0&&(r.right<=a.left+1||r.left>=a.right-1||r.bottom<=a.top+1||r.top>=a.bottom-1);}}const audio=q(".kg-special-audio");let audioOK=kind==="home"?!!audio&&!audio.disabled&&rect(audio).right<=l.left+1&&audio.getAttribute("aria-pressed")==="false"&&w.qaAudio.fetches===0&&w.qaAudio.sources.length===0:!audio;let copyOK=kind!=="home"||q(".kg-special-home-title").textContent==="Padoomsday ya viene";if(kind==="home"){audio.click();for(let i=0;i<20;i++)await Promise.resolve();const first=w.qaAudio.sources[0];audioOK=audioOK&&!!first&&first.started&&first.loop&&Math.abs(first.loopEnd/first.playbackRate.value-2)<1e-9&&w.qaAudio.fetches===1&&w.qaAudio.decodes===1&&audio.getAttribute("aria-pressed")==="true";audio.click();audioOK=audioOK&&first.stopped&&audio.getAttribute("aria-pressed")==="false";audio.click();for(let i=0;i<20;i++)await Promise.resolve();audioOK=audioOK&&w.qaAudio.sources.length===2&&w.qaAudio.fetches===1&&w.qaAudio.decodes===1;}const original=kind==="home"?q("[data-kg-special-original]"):null;const hasDrawer=["home","about","timeline"].includes(kind);let drawerOK=true;if(hasDrawer){q("#menu-open").click();drawerOK=w.getComputedStyle(q("#menu-overlay")).display!=="none"&&q("#menu-open").getAttribute("aria-expanded")==="true";}const originalHidden=kind!=="home"||w.getComputedStyle(original).display==="none";d.documentElement.lang="ja";await Promise.resolve();const localized=clock.querySelector("small").textContent==="月";copyOK=copyOK&&(kind!=="home"||q(".kg-special-home-title").textContent==="パドゥームズデイが迫る");w.qaNow='+target+';d.dispatchEvent(new w.Event("visibilitychange"));const restored=!q(".kg-special-clock-clock")&&!d.documentElement.hasAttribute("data-kg-special")&&(kind!=="home"||w.getComputedStyle(original).display!=="none")&&(!hasDrawer||(!q("#menu-overlay").classList.contains("open")&&!d.body.classList.contains("scroll-lock")));audioOK=audioOK&&(kind!=="home"||(w.qaAudio.closed&&w.qaAudio.sources.every(s=>s.stopped)&&!q(".kg-special-audio")));results.push({kind,width,noOverlap,center,audioOK,copyOK,originalHidden,localized,restored,drawerOK,navOK});}catch(e){results.push({kind:f.dataset.kind,width:f.dataset.width,error:String(e)})}}document.documentElement.setAttribute("data-qa",JSON.stringify(results));});</script></body></html>';
 const server=createServer((req,res)=>{const p=new URL(req.url,'http://localhost').pathname.slice(1);res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(shapes[p]?fixture(p):root)});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{const r=await new Promise((resolve,reject)=>{const child=spawn(chrome,['--headless','--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--no-first-run','--window-size=1500,900','--virtual-time-budget=20000','--dump-dom','http://127.0.0.1:'+server.address().port+'/'],{stdio:['ignore','pipe','pipe']});let output='',error='';child.stdout.on('data',b=>output+=b);child.stderr.on('data',b=>error=(error+b).slice(-2000));child.on('error',reject);child.on('close',code=>resolve({code,output,error}));});assert.equal(r.code,0,r.error);const match=r.output.match(/data-qa="([^"]+)"/);assert.ok(match,r.output.slice(-1800));const results=JSON.parse(match[1].replaceAll('&quot;','"').replaceAll('&amp;','&'));assert.equal(results.length,cases.length);for(const r of results)for(const k of ['noOverlap','center','audioOK','copyOK','originalHidden','localized','restored','drawerOK','navOK'])assert.equal(r[k],true,JSON.stringify(r));}
 finally{await new Promise(r=>server.close(r))}
});
