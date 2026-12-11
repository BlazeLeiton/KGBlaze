import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {spawn,spawnSync} from 'node:child_process';
import {timelinePage,timelineLocale,TIMELINE_PATH} from '../src/timeline-page.mjs';
import {TIMELINE_EVENTS,TIMELINE_COPY,TIMELINE_KINDS} from '../src/timeline-data.mjs';
import {routePortalRequest} from '../src/portal-route.mjs';
import worker from '../src/worker.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const home=read('../public/home.html');
const origin='https://kgblaze.dpdns.org';
const locales=['es','en','ja'];
const assetEnv={ASSETS:{fetch:async request=>new URL(request.url).pathname==='/home.html'?new Response(home):new Response('',{status:404})}};

test('timeline is explicitly routed; aliases and method restrictions stay narrow',async()=>{
 assert.equal(TIMELINE_PATH,'/about/timeline/');
 assert.equal(routePortalRequest(new Request(origin+'/about/timeline/?lang=ja')).isPortal,true);
 const redir=routePortalRequest(new Request(origin+'/about/timeline?lang=ja')).response;
 assert.equal(redir.status,308);assert.equal(redir.headers.get('Location'),origin+TIMELINE_PATH+'?lang=ja');
 assert.equal(routePortalRequest(new Request(origin+'/about/models/')).response.status,404);
 assert.equal(routePortalRequest(new Request(origin+TIMELINE_PATH,{method:'POST'})).response.status,405);
 assert.match(home,/<a class="card" href="\/about\/">/);
 assert.match(read('../wrangler.toml'),/"\/about\/timeline", "\/about\/timeline\/"/);
 assert.equal(timelineLocale(new Request(origin+TIMELINE_PATH,{headers:{Cookie:'kgblaze_lang=ja'}})),'ja');
 for(const lang of locales){
  const r=await worker.fetch(new Request(origin+TIMELINE_PATH+'?lang='+lang),assetEnv,{});
  assert.equal(r.status,200);assert.equal(r.headers.get('Content-Language'),lang);assert.match(await r.text(),new RegExp('<html lang="'+lang+'">'));
 }
 const head=await worker.fetch(new Request(origin+TIMELINE_PATH,{method:'HEAD'}),assetEnv,{});
 assert.equal(head.status,200);assert.equal(await head.text(),'');
});
test('approved chronology and three complete localizations, preserving hierarchy and privacy',()=>{
 assert.equal(TIMELINE_EVENTS.length,55);
 for(const v of [...Object.values(TIMELINE_COPY),...Object.values(TIMELINE_KINDS),...TIMELINE_EVENTS.flatMap(e=>[e.title,e.desc,e.d,e.stat])])if(Array.isArray(v)){assert.equal(v.length,3);assert.ok(v.every(s=>typeof s==='string'&&s.length))}
 const count=TIMELINE_EVENTS.filter(e=>e.title).length;
 for(const lang of locales){
  const html=timelinePage(home,lang);
  assert.equal((html.match(/<article class="journey-event/g)||[]).length,count);
  assert.equal((html.match(/<section class="journey-year">/g)||[]).length,10);
  assert.match(html,/href="\/music\/assets\/typography-v1.css"/);
  assert.match(html,/href="\/about\/"/);assert.match(html,/href="\/departures\/"/);
  assert.match(html,new RegExp('data-lang="'+lang+'" aria-pressed="true"'));
  assert.doesNotMatch(html,/<iframe|VRChat Talent|Sora no Yume|UCO Preparatoria|<select/);
  assert.match(html,/journey-event theatre major feature/);
  assert.match(html,/journey-event film major feature/);
  assert.match(html,/journey-sub[^>]*><article class="journey-event identity/);
  assert.match(html,/Let's be ONE|Let&#39;s be ONE/);
  assert.match(html,/Project Relight/);
 }
 const es=timelinePage(home,'es'),en=timelinePage(home,'en'),ja=timelinePage(home,'ja');
 assert.match(es,/Adachi y Shimamura/);assert.match(en,/Adachi and Shimamura/);assert.match(ja,/安達としまむら/);
 assert.match(es,/24–26 de octubre/);assert.match(en,/October 24–26/);assert.match(ja,/10月24〜26日/);
 assert.match(es,/FORMULA 1 GRAN PREMIO DE LA CIUDAD DE MÉXICO 2024/);
 assert.match(ja,/ポケットモンスター/);assert.match(ja,/Pokémon Revolution Online/);
 assert.match(es,/Muchos destinos,/);assert.match(es,/un solo origen\./);
 assert.doesNotMatch(es,/location\.replace\(u\.href\)/);
 assert.match(es,/href="https:\/\/www\.youtube\.com\/watch\?v=aqNZaI72bGM"/);
 assert.match(es,/href="https:\/\/discord\.gg\/n8HFKxhynt"/);
});
test('Chrome: ten year groups and all cards fit at desktop and mobile widths in ES/EN/JP',{timeout:120000},async t=>{
 const chrome=[process.env.CHROME_BIN,'google-chrome','google-chrome-stable','chromium','chromium-browser'].filter(Boolean).find(x=>spawnSync(x,['--version'],{timeout:2500}).status===0);
 if(!chrome){t.skip('Chromium unavailable');return}
 const fonts=(read('../public/index.html').match(/@font-face\{font-family:'(?:Garnett|Noto Sans JP Project)'[^}]*\}/g)||[]).join('\n').replace(/font-display:block/g,'font-display:swap');
 const widths=[320,360,390,760,1024,1440];
 const matrix=locales.flatMap(l=>widths.map(w=>({l,w})));
 const probe=String.raw`<script>
 window.addEventListener('load',async()=>{await document.fonts.ready;const images=[...document.querySelectorAll('.journey-visual img')];const d=document.documentElement,c=[...document.querySelectorAll('.journey-event')],major=document.querySelector('.journey-event.feature h4'),minor=document.querySelector('.journey-event.minor h4');const menu=document.getElementById('menu-open'),overlay=document.getElementById('menu-overlay');const visuals=[...document.querySelectorAll('.journey-visual.pictogram,.journey-visual.wordmark,.journey-visual.platform,.journey-visual.emblem')],unframed=visuals.every(el=>{const s=getComputedStyle(el);return s.backgroundColor==='rgba(0, 0, 0, 0)'&&s.backgroundImage==='none'&&parseFloat(s.borderTopWidth)===0&&parseFloat(s.borderRightWidth)===0&&parseFloat(s.borderBottomWidth)===0&&parseFloat(s.borderLeftWidth)===0}),pictogramSize=Math.min(...[...document.querySelectorAll('.journey-visual.pictogram svg')].map(el=>el.getBoundingClientRect().width)),contrast=[...document.querySelectorAll('.journey-visual.light-ink img,.journey-visual.edge-contrast img')].every(el=>getComputedStyle(el).filter!=='none');const logo=name=>document.querySelector('.journey-visual img[src$="/'+name+'.png"]'),plus=logo('ddlc-plus'),tower=logo('tower-of-fantasy'),fit=['little-nightmares-original','skywalker-saga'].every(name=>{const el=logo(name),a=el.getBoundingClientRect(),b=el.parentElement.getBoundingClientRect();return getComputedStyle(el).objectFit==='contain'&&a.left>=b.left&&a.right<=b.right&&a.top>=b.top&&a.bottom<=b.bottom}),adjusted=getComputedStyle(plus).objectFit==='cover'&&tower.getBoundingClientRect().width>tower.parentElement.getBoundingClientRect().width*1.7;const pair=[...document.querySelectorAll('.journey-event.paired-pokemon')],centers=pair.map(el=>{const b=el.querySelector('.journey-visual').getBoundingClientRect();return b.top+b.height/2}),paired=pair.length===2&&Math.abs(centers[0]-centers[1])<=2;const m={width:innerWidth,paired,unframed,pictogramSize,contrast,fit,adjusted,overflow:d.scrollWidth-d.clientWidth,cards:c.length,media:images.length,clipped:c.filter(x=>x.scrollWidth>x.clientWidth+2).length,major:parseFloat(getComputedStyle(major).fontSize),minor:parseFloat(getComputedStyle(minor).fontSize),columns:getComputedStyle(document.querySelector('.journey-cards')).gridTemplateColumns.split(' ').length,header:document.querySelector('header').getBoundingClientRect().height,mobile:getComputedStyle(menu).display!=='none'};parent.postMessage(m,'*')});
 </script>`;
 const server=createServer((req,res)=>{
  const u=new URL(req.url,'http://localhost');
  if(/^\/about\/timeline\/assets\/[a-z0-9-]+\.(png|jpg)$/.test(u.pathname)){res.writeHead(200,{'Content-Type':u.pathname.endsWith('.jpg')?'image/jpeg':'image/png'});res.end(readFileSync(new URL('../public'+u.pathname,import.meta.url)));return}
  if(u.pathname==='/music/assets/typography-v1.css'){res.writeHead(200,{'Content-Type':'text/css'});res.end(fonts);return}
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
  if(u.pathname==='/outer'){
   res.end('<!doctype html><html><body><script>const results=[];window.addEventListener("message",e=>{results.push(e.data);document.documentElement.setAttribute("data-qa",JSON.stringify(results))})</script>'+matrix.map(({l,w})=>'<iframe src="/inner?lang='+l+'" style="width:'+w+'px;height:850px;border:0"></iframe>').join('')+'</body></html>');return
  }
  // Isolate each locale to test layout without the shared browser storage broadcasting between iframes.
  res.end(timelinePage(home,u.searchParams.get('lang')).replace(/<script>[\s\S]*?<\/script>/g,'').replace('</body>',probe+'</body>'));
 });
 await new Promise(done=>server.listen(0,'127.0.0.1',done));
 try{
  const result=await new Promise((resolve,reject)=>{
   const child=spawn(chrome,['--headless','--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--no-first-run','--window-size=1600,1000','--virtual-time-budget=15000','--dump-dom','http://127.0.0.1:'+server.address().port+'/outer'],{stdio:['ignore','pipe','pipe']});
   let output='',error='';child.stdout.on('data',b=>output+=b);child.stderr.on('data',b=>error=(error+b).slice(-2000));child.on('error',reject);child.on('close',code=>resolve({code,output,error}));
  });
  assert.equal(result.code,0,result.error);
  const m=result.output.match(/data-qa="([^"]+)"/);assert.ok(m,'no browser probe');
  const actual=JSON.parse(m[1].replaceAll('&quot;','"').replaceAll('&amp;','&'));
  assert.equal(actual.length,matrix.length,JSON.stringify(actual));
  for(const a of actual){
   assert.ok(a.overflow<=2,JSON.stringify(a));assert.equal(a.clipped,0,JSON.stringify(a));assert.ok(a.media>=25,JSON.stringify(a));assert.equal(a.unframed,true,JSON.stringify(a));assert.ok(a.pictogramSize>=(a.width<=760?32:40),JSON.stringify(a));assert.equal(a.contrast,true,JSON.stringify(a));assert.equal(a.fit,true,JSON.stringify(a));assert.equal(a.adjusted,true,JSON.stringify(a));assert.equal(a.cards,TIMELINE_EVENTS.filter(e=>e.title).length);
   assert.ok(a.major>=24&&a.minor>=16,JSON.stringify(a));assert.equal(a.mobile,a.width<=760,JSON.stringify(a));
   if(a.width<=390)assert.equal(a.columns,1,JSON.stringify(a));
   if(a.width>=1024){assert.equal(a.columns,2,JSON.stringify(a));assert.equal(a.paired,true,JSON.stringify(a));}
  }
 }finally{await new Promise(done=>server.close(done))}
});

test('Chrome: language buttons translate in place, preserving DOM and linked titles',{timeout:60000},async t=>{
 const chrome=[process.env.CHROME_BIN,'google-chrome','google-chrome-stable','chromium','chromium-browser'].filter(Boolean).find(x=>spawnSync(x,['--version'],{timeout:2500}).status===0);
 if(!chrome){t.skip('Chromium unavailable');return}
 const probe='<script>window.addEventListener("load",()=>{const card=document.querySelector(".journey-event"),link=document.querySelector(".journey-event h4 a"),url=link.href;document.querySelector("[data-lang=ja]").click();const jp=[...document.querySelectorAll(".journey-date")].some(x=>x.textContent.includes("10月24〜26日"))&&document.documentElement.lang==="ja"&&document.querySelector(".journey-crumb").textContent.trim()==="KGBlaze · Blazeについて · 歩み";document.querySelector("[data-lang=en]").click();const en=[...document.querySelectorAll(".journey-date")].some(x=>x.textContent.includes("October 24–26"))&&document.documentElement.lang==="en"&&document.querySelector(".journey-crumb").textContent.trim()==="KGBlaze · About Blaze · Timeline";document.querySelector("[data-lang=es]").click();const es=[...document.querySelectorAll(".journey-date")].some(x=>x.textContent.includes("24–26 de octubre"))&&document.documentElement.lang==="es"&&document.querySelector(".journey-crumb").textContent.trim()==="KGBlaze · Sobre Blaze · Trayectoria";document.documentElement.dataset.localeQa=JSON.stringify({jp,en,es,same:card===document.querySelector(".journey-event"),link:link===document.querySelector(".journey-event h4 a")&&link.href===url,images:[...document.querySelectorAll(".journey-visual img")].length,broken:[...document.querySelectorAll(".journey-visual img")].filter(img=>!img.complete||!img.naturalWidth).length,menu:Math.abs(document.querySelector(".journey-title-row").getBoundingClientRect().top-document.getElementById("menu-open").getBoundingClientRect().top)<80,diagonal:getComputedStyle(document.querySelector(".journey-hero"),"::after").display,nav:performance.getEntriesByType("navigation").length});})</script>';
 const server=createServer((req,res)=>{if(/^\/about\/timeline\/assets\/[a-z0-9-]+\.(png|jpg)$/.test(req.url)){res.writeHead(200,{'Content-Type':req.url.endsWith('.jpg')?'image/jpeg':'image/png'});return res.end(readFileSync(new URL('../public'+req.url,import.meta.url)))}if(req.url.startsWith('/music/assets/')){res.writeHead(200,{'Content-Type':'text/css'});return res.end('')};res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(timelinePage(home,'es').replaceAll('loading="lazy"','loading="eager"').replace('</body>',probe+'</body>'))});
 await new Promise(done=>server.listen(0,'127.0.0.1',done));
 try{
 const result=await new Promise((resolve,reject)=>{const c=spawn(chrome,['--headless','--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--no-first-run','--window-size=390,900','--virtual-time-budget=15000','--dump-dom','http://127.0.0.1:'+server.address().port+'/about/timeline/'],{stdio:['ignore','pipe','pipe']});let out='',err='';c.stdout.on('data',b=>out+=b);c.stderr.on('data',b=>err=(err+b).slice(-2000));c.on('error',reject);c.on('close',code=>resolve({code,out,err}));});
 assert.equal(result.code,0,result.err);const m=result.out.match(/data-locale-qa="([^"]+)"/);assert.ok(m,'Missing live locale probe');const a=JSON.parse(m[1].replaceAll('&quot;','"').replaceAll('&amp;','&'));assert.deepEqual(a,{jp:true,en:true,es:true,same:true,link:true,images:25,broken:0,menu:true,diagonal:'none',nav:1});
 }finally{await new Promise(done=>server.close(done))}
});

test('Public series links match the verified Studio playlist IDs in all locales',()=>{
 const expected={
 'Star Wars Jedi: Fallen Order':'PLEnd6SFhXSlm6FvGF8Xhkqe_BysACq9WT','Star Wars Jedi: Survivor':'PLEnd6SFhXSlm6FvGF8Xhkqe_BysACq9WT',
 'Palworld · Viajes Puchamon':'PLEnd6SFhXSllxGdFC436UvHhwFpdntzeI',
 'Doki Doki Literature Club!':'PLEnd6SFhXSlk-AdJXm-GrA8eE3wp49RSA','Doki Doki Literature Club Plus!':'PLEnd6SFhXSlk-AdJXm-GrA8eE3wp49RSA',
 'NEEDY STREAMER OVERLOAD':'PLEnd6SFhXSlmZTnnE9OlPP-jP7yo5oCLg',
 'Little Nightmares':'PLEnd6SFhXSlkB0wzhMSlSus0bRpUF8JHz','Little Nightmares II':'PLEnd6SFhXSlkB0wzhMSlSus0bRpUF8JHz',
 'HogwartsCraft 4':'PLEnd6SFhXSllrIpvTgJ9ML64AoeWWT6PF','LumosCraft':'PLEnd6SFhXSlkZtlIfNxNo4jGUWfVkSlnj','Cobblepals':'PLEnd6SFhXSlk45LcLf6EMmqiQQSbmqDTm',
 'Hogwarts Legacy':'PLEnd6SFhXSln0corKAWMl4_NEPfGTMRYm','Find Love or Die Trying':'PLEnd6SFhXSllP2CSY41GvJ-NJ0ixqFmam'
 };
 for(const [i,l] of locales.entries()){
 const html=timelinePage(home,l);
 const payload=JSON.parse(html.match(/id="journey-locales">([\s\S]*?)<\/script>/)[1]);
 const matches=[...html.matchAll(/<h4><a href="([^"]+)"[^>]*><span data-journey-loc="(\d+)">/g)];
 assert.equal(matches.length,24);
 assert.equal((html.match(/class="journey-date"><span data-journey-loc=/g)||[]).length,TIMELINE_EVENTS.filter(e=>e.title).length);
 for(const [title,id] of Object.entries(expected)){
 const e=TIMELINE_EVENTS.find(e=>(Array.isArray(e.title)?e.title[0]:e.title)===title);
 assert.ok(e,title);
 const value=Array.isArray(e.title)?e.title[i]:e.title;
 assert.ok(matches.some(m=>m[1]==='https://www.youtube.com/playlist?list='+id&&payload.values[+m[2]][i]===value),title+' '+l);
 }
 }
});

test('Contextual actions match linked titles and translate in all locales',()=>{
 for(const [i,l] of locales.entries()){
 const html=timelinePage(home,l);
 const titles=[...html.matchAll(/<h4><a href="([^"]+)"/g)].map(m=>m[1]);
 const actions=[...html.matchAll(/<a class="journey-action" href="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(titles.length,24);
 assert.deepEqual(actions,titles);
 assert.ok(html.includes(['Ver cortometraje','Watch short film','短編映画を見る'][i]));
 assert.ok(html.includes(['Ver concierto','Watch concert','コンサートを見る'][i]));
 assert.ok(html.includes('https://drive.google.com/file/d/1QI7pT7rgvaopOoMIt4F5YlSOB_mDOJIf/view'));
 assert.ok(html.includes('https://www.youtube.com/watch?v=cg5N4YDEZPo'));
 assert.doesNotMatch(html,/content:\s*" ↗"/);
 }
});

 test('Partnerships factual synchronization preserves chronology, localized titles and contextual actions',()=>{
 const title=e=>Array.isArray(e.title)?e.title[0]:e.title;
 const production=TIMELINE_EVENTS.find(e=>title(e)==='El limbo · Producción');
 const preview=TIMELINE_EVENTS.find(e=>title(e)==='El limbo · Avant-première');
 const channel=TIMELINE_EVENTS.find(e=>title(e)==='El limbo · Estreno en el canal');
 assert.equal(production.y,'2022');assert.equal(preview.y,'2024');assert.equal(channel.y,'2025');
 assert.equal(preview.d[0],'16 de mayo');assert.match(preview.desc[0],/anunciada/);
 assert.equal(channel.title[1],'Limbo · Channel premiere');assert.equal(channel.title[2],'Limbo・チャンネル初公開');
 const concert=TIMELINE_EVENTS.find(e=>title(e)==='Sueño Liminal');assert.equal(concert.d[0],'21 de febrero');assert.match(concert.desc[2],/VTuberデビュー2周年/);
 for(const [i,l] of locales.entries()){
 const html=timelinePage(home,l);assert.ok(html.includes('Nuqleo'));assert.ok(html.includes('AdaShima and Chill'));assert.ok(html.includes('Doki Doki Reading Club'));assert.ok(html.includes('cg5N4YDEZPo'));
 assert.ok(html.includes(['El limbo · Avant-première','Limbo · Preview screening','Limbo・先行上映'][i]));
 }
 });

test('Editorial archive uses only local verified images; preserves links, notes and all locales',async()=>{
 for(const l of locales){
 const html=timelinePage(home,l);
 const urls=[...html.matchAll(/src="(\/about\/timeline\/assets\/[^"]+)"/g)].map(m=>m[1]);
 assert.equal(urls.length,19);
 for(const url of urls){assert.ok(readFileSync(new URL('../public'+url,import.meta.url)).length>100);assert.equal(routePortalRequest(new Request(origin+url)).isPortal,true)}
 assert.match(html,/src="\/about\/timeline\/assets\/el-limbo.png"/);
 assert.match(html,/src="\/about\/timeline\/assets\/ddlc.png"/);
 assert.match(html,/data-icon="flag"/);
 assert.match(html,/data-icon="plane-takeoff"/);
 assert.match(html,/data-icon="drama"/);
 for(const icon of ["drama","music","clapperboard","gamepad-2","flag","wand-sparkles","users","plane-takeoff"])assert.ok(html.includes(`data-icon="${icon}"`),icon);
 assert.equal((html.match(/<a class="journey-action"/g)||[]).length,24);
 }
 const imageURL=origin+'/about/timeline/assets/el-limbo.png';
 const actualAsset={ASSETS:{fetch:async request=>new Response(readFileSync(new URL('../public'+new URL(request.url).pathname,import.meta.url)),{headers:{'Content-Type':'image/png'}})}};
 const response=await worker.fetch(new Request(imageURL),actualAsset,{});assert.equal(response.status,200);assert.equal(response.headers.get('Content-Type'),'image/png');assert.ok((await response.arrayBuffer()).byteLength>100);
 assert.equal(routePortalRequest(new Request(origin+'/about/timeline/assets/unknown.png')).response.status,404);
 assert.equal(routePortalRequest(new Request(origin+'/about/timeline/assets/el-limbo.png',{method:'POST'})).response.status,405);
});

 test('Wordmarks retain original files and apply contrast only where needed',()=>{
 const html=timelinePage(home,'es');
 assert.doesNotMatch(html,/class="journey-visual wordmark dark"/);
 for(const name of ['jedi-survivor','tower-of-fantasy','little-nightmares-original','little-nightmares-ii'])assert.ok(html.includes('class="journey-visual wordmark light-ink" aria-hidden="true"><img src="/about/timeline/assets/'+name+'.png"'),name);
 for(const name of ['skywalker-saga','hogwarts-legacy','needy-streamer-overload','palworld'])assert.ok(html.includes('class="journey-visual wordmark edge-contrast" aria-hidden="true"><img src="/about/timeline/assets/'+name+'.png"'),name);
 assert.ok(html.includes('class="journey-visual wordmark" aria-hidden="true"><img src="/about/timeline/assets/jedi-fallen-order.png"'));
 });

test('HogwartsCraft and LumosCraft share the approved wand; Cobblepals uses the original transparent Cobblemon emblem',()=>{
 const html=timelinePage(home,'es');
 assert.equal((html.match(/data-icon="wand-sparkles"/g)||[]).length,2);
 assert.equal((html.match(/src="\/about\/timeline\/assets\/minecraft\.png"/g)||[]).length,0);
 assert.equal((html.match(/class="journey-visual emblem" aria-hidden="true"><img src="\/about\/timeline\/assets\/cobblemon-emblem\.png"/g)||[]).length,1);
 const png=readFileSync(new URL("../public/about/timeline/assets/cobblemon-emblem.png",import.meta.url));
 assert.equal(png.readUInt32BE(16),232);assert.equal(png.readUInt32BE(20),256);assert.equal(png[25],6);
});

test('Publisher logos for both Find Love or Die Trying titles, paired 2026 cards and preserved F1 editorial flags',()=>{
 for(const l of locales){const html=timelinePage(home,l);for(const n of ['flodt','flodt-sequel']){assert.ok(html.includes('class="journey-visual novel-logo" aria-hidden="true"><img src="/about/timeline/assets/'+n+'.png"'));const png=readFileSync(new URL('../public/about/timeline/assets/'+n+'.png',import.meta.url));assert.equal(png[25],6);}
 assert.equal((html.match(/<article class="journey-event [^"]*paired-pokemon"/g)||[]).length,2);assert.equal((html.match(/data-icon="flag"/g)||[]).length,2);}
});

test('Motorsport editorial references use official event titles, generic labels and localized independence notice',()=>{
 for(const l of locales){const html=timelinePage(home,l);for(const y of [2023,2024,2025])assert.ok(html.includes('FORMULA 1 GRAN PREMIO DE LA CIUDAD DE MÉXICO '+y));assert.match(html,/class="journey-editorial-notice"/);assert.equal((html.match(/data-icon="flag"/g)||[]).length,2);assert.doesNotMatch(html,/src="[^\"]*\/f1(?:-logo)?\.(?:png|svg)"/i);assert.doesNotMatch(html,/data-icon="book-open"/);}
 assert.deepEqual(TIMELINE_KINDS.f1,['Comentario deportivo','Sports commentary','レース実況']);
 assert.deepEqual(TIMELINE_KINDS.volunteer,['Voluntariado deportivo','Sports volunteering','スポーツボランティア']);
});

test('Simplified breadcrumb is localized without changing the page heading',()=>{
 const expected=['KGBlaze · Sobre Blaze · Trayectoria','KGBlaze · About Blaze · Timeline','KGBlaze · Blazeについて · 歩み'];
 const headings=['Trayectoria artística','Artistic journey','活動の歩み'];
 for(const [i,l] of locales.entries()){const html=timelinePage(home,l);assert.ok(html.includes('<title>'+headings[i]+' | KGBlaze</title>'));const crumb=html.match(/<div class="journey-crumb">([\s\S]*?)<\/div>/);assert.ok(crumb);assert.equal(crumb[1].replace(/<[^>]+>/g,'').trim(),expected[i]);}
});

 test('international source-work titles preserve the local performance identity and linked project brands',()=>{const b=TIMELINE_EVENTS.find(e=>e.title?.[0]==='El libro de la vida · Gira por España');assert.deepEqual(b.title,['El libro de la vida · Gira por España','The Book of Life · Spain tour','ブック・オブ・ライフ ～マノロの数奇な冒険～・スペイン公演']);const p=TIMELINE_EVENTS.find(e=>e.title?.[0]==='El corazón delator');assert.deepEqual(p.title,['El corazón delator','The Tell-Tale Heart','告げ口する心臓']);assert.ok(TIMELINE_EVENTS.some(e=>Array.isArray(e.title)&&e.title[2].includes('ヘアスプレー')&&e.title[0].includes('Hairspray')));assert.ok(TIMELINE_EVENTS.some(e=>Array.isArray(e.title)&&e.title[0]==='Palworld · Viajes Puchamon'&&e.title[2].includes('パルワールド')));});

test('localized LEGO title keeps its original playlist and artwork',()=>{const e=TIMELINE_EVENTS.find(e=>e.title?.[0]==='LEGO Star Wars: La Saga de Skywalker');assert.equal(e.title[1],'LEGO Star Wars: The Skywalker Saga');for(const l of locales){const h=timelinePage(home,l);assert.ok(h.includes('PLEnd6SFhXSlkRqqzuYa-tk4AWSvK5D4uE'));assert.ok(h.includes('/about/timeline/assets/skywalker-saga.png'));}});

test('Recovered theatre archive enriches the chronology without elevating Mulan or disclosing uncertain role and author credits',()=>{
 const [first,mulan,book]=TIMELINE_EVENTS;assert.equal(first.y,'2016–2017');assert.equal(mulan.id,'mulan-2017');assert.equal(mulan.s,'wide');assert.equal(book.id,'libro-vida-gira-2018');assert.equal(book.s,'major feature');
 const heart=TIMELINE_EVENTS.find(e=>e.title?.[0]==='El corazón delator'),hair=TIMELINE_EVENTS.find(e=>e.title?.[0]==="Hairspray · You Can't Stop the Beat");assert.deepEqual(heart.desc,["Participación en una adaptación teatral del relato de Edgar Allan Poe, centrada en la reconstrucción narrativa de un crimen y el deterioro psicológico de su protagonista.","Participation in a stage adaptation of Edgar Allan Poe's short story, centred on the narrative reconstruction of a crime and its protagonist's psychological deterioration.","エドガー・アラン・ポーの短編小説を原作とした舞台作品に出演。事件の再構成と主人公の心理的な崩壊を中心に描いた作品。"]);assert.deepEqual(hair.desc,["Participación en una presentación de teatro musical que combinó actuación en español, interpretación vocal en inglés y danza.","Participation in a musical theatre showcase combining acting in Spanish, vocal performance in English and dance.","スペイン語での演技、英語での歌唱、ダンスを組み合わせたミュージカル公演に参加。"]);
 for(const [i,lang] of ['es','en','ja'].entries()){const html=timelinePage(home,lang);assert.match(html,/class="journey-event theatre wide" id="mulan-2017"/);assert.ok(html.includes(mulan.desc[i].replaceAll("'","&#39;")));assert.ok(html.includes(heart.desc[i].replaceAll("'","&#39;")));assert.doesNotMatch(html,/href="\/partnerships\/portfolio\//);}
});

test('Public theatre chronology excludes personal production credits in every locale',()=>{
 const e=TIMELINE_EVENTS.find(e=>e.id==='mulan-2017');assert.ok(e);assert.ok(e.desc.every(s=>!s.includes('Wendy Arteaga')));
 for(const lang of locales){const h=timelinePage(home,lang);assert.doesNotMatch(h,/Wendy Arteaga|UCO Preparatoria/);}
});
