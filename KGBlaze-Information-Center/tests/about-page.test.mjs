import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createServer} from 'node:http';
import {spawn,spawnSync} from 'node:child_process';
import worker from '../src/worker.mjs';
import {aboutPage,ABOUT_PATH,ABOUT_ASSET_PATHS} from '../src/about-page.mjs';
import {routePortalRequest} from '../src/portal-route.mjs';
const home=readFileSync(new URL('../public/home.html',import.meta.url),'utf8');
test('About Blaze: read-only route, canonical alias and seven real images',()=>{
 assert.equal(ABOUT_PATH,'/about/');
 assert.equal(ABOUT_ASSET_PATHS.size,7);
 const base='https://kgblaze.dpdns.org';
 assert.equal(routePortalRequest(new Request(base+'/about')).response.status,308);
 assert.equal(routePortalRequest(new Request(base+ABOUT_PATH)).isPortal,true);
 assert.equal(routePortalRequest(new Request(base+ABOUT_PATH,{method:'POST'})).response.status,405);
 for(const p of ABOUT_ASSET_PATHS){assert.equal(routePortalRequest(new Request(base+p)).isPortal,true);assert.ok(existsSync(new URL('../public'+p,import.meta.url)),p);}
});
test('About Blaze: shared chrome and trilingual text with image-only controls',()=>{
 for(const l of ['es','en','ja']){
  const html=aboutPage(home,l);
  assert.ok(html.includes('<html lang="'+l+'"'));
  assert.ok(html.includes('id="menu-open"'));assert.ok(html.includes('class="social"'));assert.ok(html.includes('class="social-bottom"'));
  assert.ok(html.includes('id="form-switch"'));assert.ok(html.includes('art-thumb-image'));assert.ok(!html.includes('<small>${e(name)}</small>'));
  assert.ok(html.includes('prefers-reduced-motion'));assert.ok(html.includes('Ayso'));assert.ok(html.includes('starmi_art'));
  assert.ok(html.includes('Lleguemos más lejos juntos'));assert.ok(html.includes('Let\'s reach further together'));assert.ok(html.includes('共に、もっと遠くへ'));
  for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))assert.doesNotThrow(()=>new Function(m[1]));
 }
});

test('About Blaze: Worker serves the page, route alias, assets and safe methods',async()=>{
 const base='https://kgblaze.dpdns.org', env={ASSETS:{fetch:async req=>{const p=new URL(req.url).pathname;if(p==='/home.html')return new Response(home);if(ABOUT_ASSET_PATHS.has(p))return new Response(readFileSync(new URL('../public'+p,import.meta.url)),{headers:{'Content-Type':'image/webp'}});return new Response('',{status:404})}}};
 const response=await worker.fetch(new Request(base+'/about/?lang=ja'),env,{});
 assert.equal(response.status,200);assert.equal(response.headers.get('Content-Language'),'ja');assert.match(await response.text(),/<html lang="ja">/);
 for(const p of ABOUT_ASSET_PATHS){const r=await worker.fetch(new Request(base+p),env,{});assert.equal(r.status,200);const b=Buffer.from(await r.arrayBuffer());assert.equal(b.subarray(8,12).toString(),'WEBP');}
 assert.match(readFileSync(new URL('../wrangler.toml',import.meta.url),'utf8'),/"\/about", "\/about\/", "\/about\/assets\/\*"/);
});
test('Chrome: paired original images, image-only controls, mobile layout, in-place swap, Rosy exception',{timeout:90000},async t=>{
 const chrome=[process.env.CHROME_BIN,'google-chrome','google-chrome-stable','chromium','chromium-browser'].filter(Boolean).find(x=>spawnSync(x,['--version'],{timeout:2500}).status===0);
 if(!chrome){t.skip('Chromium unavailable');return;}
 const probe='<script>window.addEventListener("load",async()=>{try{const q=s=>document.querySelector(s),qa=s=>[...document.querySelectorAll(s)],wait=()=>new Promise(r=>setTimeout(r,650)),thumb=i=>q("[data-art=\\""+i+"\\"]"),sw=q("#form-switch"),checks=[];for(let i=0;i<8&&!q(".form-layer.front");i++)await wait();let initial=q(".form-layer.front").dataset.form;for(let i=0;i<8&&!qa(".thumb img").every(img=>img.naturalWidth>0);i++)await wait();const originalStage=q("#art-display"),originalLayers=qa(".form-layer"),originalThumbs=qa(".thumb img");thumb(1).click();await wait();const heldArt=originalStage.dataset.category==="0"&&originalStage.getAttribute("aria-busy")==="true"&&originalLayers.every(el=>el.isConnected&&el.querySelector("img").naturalWidth>0)&&originalThumbs.every(el=>el.isConnected&&el.naturalWidth>0);thumb(2).click();await wait();const latestArt=originalStage.dataset.category==="2";window.__releaseArt();await wait();const staleIgnored=originalStage.dataset.category==="2";thumb(0).click();await wait();for(const i of [0,1,3]){thumb(i).click();await wait();const layers=qa(".form-layer"),front=q(".form-layer.front");const primary=front.getBoundingClientRect(),secondary=q(".form-layer.ab-back").getBoundingClientRect();const f=front.dataset.form;sw.click();await wait();const left=q(".form-1").getBoundingClientRect(),right=q(".form-0").getBoundingClientRect();const stage=q(".dual-stage").getBoundingClientRect();checks.push({category:i,order:i===3||left.left<right.left,contained:layers.every(el=>{const b=el.getBoundingClientRect();return b.left>=stage.left-1&&b.right<=stage.right+1&&b.top>=stage.top-1&&b.bottom<=stage.bottom+1}),paired:layers.length===2,swap:q(".form-layer.front").dataset.form!==f,sameNodes:layers.every(el=>el.isConnected),loaded:layers.every(el=>el.querySelector("img").naturalWidth>0),size:primary.height>secondary.height,notDisabled:!sw.disabled});}thumb(2).click();await wait();const rosy=qa(".form-layer"),rosyOk=sw.disabled&&rosy.length===1&&rosy[0].dataset.form==="1"&&rosy[0].querySelector("img").naturalWidth>0;thumb(0).click();await wait();const noLabels=qa(".thumb").length===4&&qa(".thumb").every(b=>!b.textContent.trim()&&b.querySelector("img")?.naturalWidth>0);const rail=q(".art-rail").getBoundingClientRect(),figure=q(".art-figure").getBoundingClientRect();const menu=q("#menu-open"),header=q("header"),langs=header.querySelector(".langs");const mobile=innerWidth<=760;const menuInTitle=menu.parentElement.classList.contains("ab-title-row")&&!header.contains(menu);const aligned=Math.abs(langs.getBoundingClientRect().right-(header.getBoundingClientRect().right-12))<=2;const menuVisible=getComputedStyle(menu).display!=="none";let menuWorks=true;const railLeft=rail.right<=figure.left+2;const retainedStage=q("#art-display"),retainedLayers=qa(".form-layer"),retainedThumbs=qa(".thumb img");let retained=true;for(const lang of ["en","ja","es"]){q("[data-lang=\\""+lang+"\\"]").click();menuWorks=menuWorks&&q("#menu-open")===menu&&menu.parentElement.classList.contains("ab-title-row")&&document.documentElement.lang===lang;retained=retained&&q("#art-display")===retainedStage&&retainedLayers.every(el=>el.isConnected)&&retainedThumbs.every(el=>el.isConnected&&el.naturalWidth>0);if(mobile){menu.click();menuWorks=menuWorks&&menu.getAttribute("aria-expanded")==="true"&&q("#menu-overlay").classList.contains("open");q("#menu-back").click();menuWorks=menuWorks&&menu.getAttribute("aria-expanded")==="false";}}const greeting=q(".ab-intro>.greeting"),greetingBox=greeting.getBoundingClientRect(),firstNarrative=greeting.nextElementSibling.getBoundingClientRect(),credits=q(".art-caption").getBoundingClientRect(),identity=q(".ab-identity").getBoundingClientRect();const greetingOrder=qa(".greeting").length===1&&!q(".ab-identity .greeting")&&greetingBox.bottom<=firstNarrative.top+1&&greetingBox.top>=identity.bottom-1&&(!mobile||greetingBox.top>=credits.bottom-1);document.documentElement.setAttribute("data-about-qa",JSON.stringify({checks,rosyOk,noLabels,left:railLeft,overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,initial,header:header.getBoundingClientRect().height,mobile,menuInTitle,aligned,menuVisible,menuWorks,retained,heldArt,latestArt,staleIgnored,greetingOrder,editorialScale:(()=>{const h1=q(".ab-title-row h1"),h2=q("#data h2"),dt=q("#data dt"),crumb=q(".crumb"),body=q(".ab-intro p:not(.greeting)");const f=x=>parseFloat(getComputedStyle(x).fontSize);return f(h1)>f(h2)&&f(h2)>f(body)&&f(dt)===12&&f(crumb)===11&&f(body)===16&&getComputedStyle(dt).textTransform==="uppercase"&&getComputedStyle(crumb).textTransform==="uppercase"&&getComputedStyle(h2).fontWeight==="600"&&getComputedStyle(body).fontFamily.includes("Garnett")&&(!mobile||f(h1)<=40&&f(h2)===24)})()}));}catch(e){document.documentElement.setAttribute("data-about-qa",JSON.stringify({error:String(e)}));}});</script>';
 const slowDecode='<script>(()=>{const original=HTMLImageElement.prototype.decode;let release;const gate=new Promise(r=>release=r);window.__releaseArt=release;HTMLImageElement.prototype.decode=function(){const ready=original.call(this);return this.src.endsWith("/ayso-glaze-full.webp")?ready.then(()=>gate):ready;};})();</script>';
 const server=createServer((req,res)=>{const p=new URL(req.url,'http://localhost').pathname;if(ABOUT_ASSET_PATHS.has(p)){res.writeHead(200,{'Content-Type':'image/webp'});return res.end(readFileSync(new URL('../public'+p,import.meta.url)));}if(p==='/music/assets/typography-v1.css'){res.writeHead(200,{'Content-Type':'text/css'});return res.end('');}res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(aboutPage(home,'es').replace('</head>',slowDecode+'</head>').replace('</body>',probe+'</body>'));});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{for(const width of [390,1440]){const result=await new Promise((resolve,reject)=>{const child=spawn(chrome,['--headless','--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--no-first-run','--window-size='+width+',900','--virtual-time-budget=22000','--dump-dom','http://127.0.0.1:'+server.address().port+'/about/'],{stdio:['ignore','pipe','pipe']});let output='',error='';child.stdout.on('data',b=>output+=b);child.stderr.on('data',b=>error=(error+b).slice(-2000));child.on('error',reject);child.on('close',code=>resolve({code,output,error}));});
 assert.equal(result.code,0,result.error);const m=result.output.match(/data-about-qa="([^"]+)"/);assert.ok(m,'browser probe not found');const a=JSON.parse(m[1].replaceAll('&quot;','"').replaceAll('&amp;','&'));assert.ok(!a.error,JSON.stringify(a));assert.equal(a.checks.length,3);for(const c of a.checks)for(const k of ['paired','swap','sameNodes','loaded','size','notDisabled','order','contained'])assert.equal(c[k],true,JSON.stringify(a));assert.equal(a.rosyOk,true);assert.equal(a.noLabels,true);assert.equal(a.left,true);assert.equal(a.menuInTitle,true);assert.equal(a.menuWorks,true);assert.equal(a.retained,true,JSON.stringify(a));assert.equal(a.heldArt,true,JSON.stringify(a));assert.equal(a.latestArt,true,JSON.stringify(a));assert.equal(a.staleIgnored,true,JSON.stringify(a));assert.equal(a.greetingOrder,true,JSON.stringify(a));assert.equal(a.editorialScale,true,JSON.stringify(a));assert.equal(a.menuVisible,a.mobile);if(a.mobile){assert.equal(a.header,56);assert.equal(a.aligned,true);}assert.ok(a.overflow<=2,JSON.stringify(a));}
 }finally{await new Promise(r=>server.close(r));}
});

test('Gallery V1.1: independent composition, face-led thumbnails and midpoint layer order',()=>{
 const html=aboutPage(home,'es');
 for(const selector of ['.dual-stage.type-0 .form-1.ab-back','.dual-stage.type-1 .form-0.front','.thumb[data-art="0"] img[data-form="0"]','.thumb[data-art="1"] img[data-form="1"]'])assert.ok(html.includes(selector),selector);
 assert.ok(html.includes('img.dataset.form=String(form)'));
 assert.ok(html.includes('z-index 0s linear .32s'));
 assert.ok(html.includes('.dual-stage.type-1 .character-image{object-fit:contain;object-position:center bottom}'));
});

test('Gallery V1.2: Blaze right foreground, Glaze left rear, no source cropping',()=>{
 const html=aboutPage(home,'es');
 for(const rule of [".kg-about .dual-stage.type-0 .form-0.front{left:19%;width:76%;height:100%;bottom:0}",".kg-about .dual-stage.type-0 .form-1.ab-back{left:7%;width:46%;height:86%;bottom:7%}",".kg-about .dual-stage.type-1 .form-0.front{left:9%;width:91%;height:100%;bottom:0}",".kg-about .dual-stage.type-1 .form-1.ab-back{left:2%;width:36%;height:82%;bottom:7%}"])assert.ok(html.includes(rule),rule);
 assert.ok(html.includes('.dual-stage.type-1 .character-image{object-fit:contain;object-position:center bottom}'));
});

test('Gallery V1.3: recovered full-body assets have expected dimensions',()=>{const html=aboutPage(home,'es');for(const [name,w,h] of [['ayso-blaze-full.webp',1060,1358],['ayso-glaze-full.webp',642,1500]]){const path='/about/assets/'+name;assert.ok(ABOUT_ASSET_PATHS.has(path));assert.ok(html.includes(path));const b=readFileSync(new URL('../public'+path,import.meta.url));assert.equal(b.subarray(12,16).toString(),'VP8X');assert.equal(b.readUIntLE(24,3)+1,w);assert.equal(b.readUIntLE(27,3)+1,h);}});

test('Gallery V1.4: mobile menu remains in contextual title; shared header stays intact',()=>{const html=aboutPage(home,'es');assert.ok(html.includes('ab-title-row'));assert.ok(!html.includes('document.querySelector("header").append(menuHost.firstElementChild)'));assert.ok(html.includes("document.querySelector('.ab-title-row').append(menuButton)"));assert.equal((html.match(/id="menu-open"/g)||[]).length,1);});

test('Gallery V1.5: a single greeting opens the narrative, after the mobile gallery',()=>{for(const lang of ['es','en','ja']){const html=aboutPage(home,lang);assert.ok(html.includes('<div class="ab-intro"><p class="greeting">'));assert.ok(html.includes('.ab-intro p:nth-child(5){font-weight:600}'));assert.equal((html.match(/class="greeting"/g)||[]).length,1);}});

test('About V1.6: scoped editorial type hierarchy, no global chrome changes',()=>{const html=aboutPage(home,'es');for(const s of ['.kg-about #main{font-family:Garnett,Arial,','font-size:clamp(34px,4.2vw,54px)','.kg-about .ab-section h2,.kg-about .related h2,.kg-about .message h2','letter-spacing:.075em;text-transform:uppercase','.kg-about .traits .text-list{columns:1}'])assert.ok(html.includes(s),s);});

test('About V1.7: preload initial pair and cache decoded nodes, retaining visible art until commit',()=>{const html=aboutPage(home,'es');for(const src of ['model-blaze.webp','model-glaze.webp'])assert.ok(html.includes('rel="preload" as="image" href="/about/assets/'+src+'"'));for(const v of ['const artCache=new Map()','img.decode()','request!==artRequest','display.replaceChildren(fragment)','if(retainedVisual)','waiting.map(rec=>rec.promise)'])assert.ok(html.includes(v),v);assert.ok(!html.includes("if(img.getAttribute('src')!==src)img.src=src"));});
