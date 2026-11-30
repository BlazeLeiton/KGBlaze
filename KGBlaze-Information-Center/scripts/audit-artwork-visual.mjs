import {createServer} from 'node:http';
import {readFile, mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import worker from '../src/worker.mjs';
import {songs} from '../src/music-catalog.mjs';
import {workFamilies} from '../src/music-works.mjs';
import {VIEWER_JS,VIEWER_CSS} from '../src/viewer-enhancements.mjs';
const root=resolve('public'),out=resolve(process.env.ARTWORK_AUDIT_DIR||'artwork-audit');
await mkdir(out,{recursive:true});
const mime={'.html':'text/html','.webp':'image/webp','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.json':'application/json'};
const assets={fetch:async req=>{try{let p=new URL(req.url).pathname;if(p==='/')p='/index.html';const file=resolve(root,'.'+p);if(!file.startsWith(root+'/'))return new Response(null,{status:404});const data=await readFile(file);return new Response(req.method==='HEAD'?null:data,{headers:{'Content-Type':mime[extname(file)]||'application/octet-stream'}});}catch{return new Response(null,{status:404});}}};
const server=createServer(async(req,res)=>{try{const result=await worker.fetch(new Request('https://kgblaze.dpdns.org'+req.url,{method:req.method,headers:{Cookie:req.headers.cookie||''}}),{ASSETS:assets});if(new URL(req.url,'http://localhost').pathname==='/departures/'&&result.ok){const html=(await result.text()).replace('</head>','<style>'+VIEWER_CSS+'</style></head>').replace('</body>','<script>'+VIEWER_JS+'</script></body>');res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(html);}else{const headers=Object.fromEntries(result.headers);if(headers.location?.startsWith('https://kgblaze.dpdns.org'))headers.location=headers.location.replace('https://kgblaze.dpdns.org','');res.writeHead(result.status,headers);res.end(Buffer.from(await result.arrayBuffer()));}}catch(e){res.writeHead(500);res.end(String(e));}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true});
const report=[];
try{
 for(const [device,width,height] of [['desktop',1440,1000],['mobile',390,844]]){
  const page=await browser.newPage({viewport:{width,height}});
  for(const lang of ['es','en','ja']){
   await page.goto(origin+'/music/songs/?lang='+lang,{waitUntil:'domcontentloaded'});
   await page.locator('.square-art img').evaluateAll(imgs=>imgs.forEach(i=>i.loading='eager'));
   await page.waitForFunction(()=>[...document.querySelectorAll('.square-art img')].every(i=>i.complete),{},{timeout:30000});
   const rows=await page.locator('.song').evaluateAll(cards=>cards.map(c=>{const a=c.querySelector('.square-art'),r=a.getBoundingClientRect();return {href:c.querySelector('a').getAttribute('href'),square:Math.abs(r.width-r.height)<1.5,kind:a.dataset.artKind,images:[...a.querySelectorAll('img')].map(i=>({src:i.currentSrc,width:i.naturalWidth,height:i.naturalHeight,hidden:i.hidden}))}}));
   assert.equal(rows.length,songs.length);
   for(const r of rows){assert.ok(r.square,r.href+' is not square');assert.notEqual(r.kind,'video',r.href+' fell back to cover video');assert.ok(r.images.length&&r.images.every(i=>i.width>0&&i.height>0&&!i.hidden),r.href+' image failed');}
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'catalog horizontal overflow');
   await page.screenshot({path:resolve(out,device+'-'+lang+'-catalog.png'),fullPage:true});
   // Test every detail route in all locales and both viewport sizes; external YouTube
   // thumbnails are not revalidated as release artwork.
   for(const s of songs){
    const response=await page.goto(origin+'/music/songs/'+(s.slug==='butter-fly'?'butter-fly-tri':s.slug)+'/?lang='+lang,{waitUntil:'domcontentloaded'});assert.equal(response.status(),200);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),s.slug+' horizontal overflow');
    const video=page.locator('.video-stage,.archive-video').first();
    assert.ok(await video.count(),s.slug+' has no video/archive stage');
    const box=await video.boundingBox();assert.ok(box&&box.width>0&&box.height>0,s.slug+' invisible video stage');
   }
   report.push({device,lang,cards:rows.length,details:songs.length,artwork:rows});
  }

  // Assert real visual color coding: not just text extraction or presence of
  // roster names in source. The rendered CSS and colored swatches matter.
  for(const [slug,expectedColors] of [
   ['ruteshi-kisuki-shiteru',9],
   ['lets-be-one',11],
   ['gimi-gimi',5],
   ['halloween-night',8]
  ]){
   await page.goto(origin+'/music/songs/'+slug+'/?lang=es',{waitUntil:'domcontentloaded'});
   const root=page.locator('section.lyrics');
   assert.equal(await root.locator('.lyric-dialogues .line-attribution').count(),slug==='ruteshi-kisuki-shiteru'?9:0,slug+' dialogue prefixes only');
   assert.equal(await root.locator('.colored-lyrics .line-attribution').evaluateAll(nodes=>nodes.filter(n=>!n.closest('.lyric-dialogues')).length),0,slug+' sung-line prefixes are forbidden');
   assert.ok(await root.locator('.color-legend .color-dot').count()>=expectedColors,slug+' palette legend');
   assert.ok(await root.locator('.colored-lyrics .color-part').count()>0,slug+' visible colored parts');
   assert.equal(await root.locator('.vocal-source-note').count(),0,slug+' must not show editorial explanations');
   if(slug==='ruteshi-kisuki-shiteru'){
    assert.equal(await root.locator('.lyric-dialogues h3').count(),0,'no standalone dialogue subtitle');
    const dialogueColors=await root.locator('.lyric-dialogues .voice-line').evaluateAll(nodes=>nodes.map(n=>getComputedStyle(n).color));
    assert.equal(dialogueColors.length,9,'all spoken parts integrated in lyric');
    assert.equal(new Set(dialogueColors).size,9,'nine distinct original-character dialogue colors');
   }

   const actualSwatches=await root.locator('.color-legend .color-dot').evaluateAll(nodes=>nodes.map(el=>getComputedStyle(el).backgroundColor));
   assert.ok(actualSwatches.some(v=>v!=='rgba(0, 0, 0, 0)'&&v!=='rgb(0, 0, 0)'),slug+' rendered swatch colors');
   await root.screenshot({path:resolve(out,device+'-'+slug+'-vocal-display.png')});
  }
  // The Halloween switch must change visible vocal attribution without a reload.
  await page.goto(origin+'/music/songs/halloween-night/?lang=es',{waitUntil:'domcontentloaded'});
  const padoruPane=page.locator('.halloween-padoru-view'),originalPane=page.locator('.halloween-original-view');
  assert.ok(await padoruPane.isVisible(),'Padoru default division should be visible');

  const padoruChorus=await padoruPane.locator('.colored-lyrics p').nth(1).innerText();
  for(const [first,second] of [
   ['Cariño no te ves muy bien','Dulce o truco, dulces me das'],
   ['Dulce o truco, dulces me das','Si te descuidas, no hay vuelta ya'],
   ['Si te descuidas, no hay vuelta ya','Aaaa-'],
   ['Aaaa-','Si te descuidas no te salvas'],
   ['Si te descuidas no te salvas','¡Halloween night!']
  ])assert.ok(padoruChorus.indexOf(first)<padoruChorus.indexOf(second),
    'Padoru sung/overlap timeline must follow the same music, '+first+' before '+second);
  assert.equal(await padoruPane.locator('.overlap-response-line').count(),5,'exact five full-line Padoru interleaved replies');
  assert.equal(await padoruPane.locator('.lyric-track-heading').count(),0,'no obsolete Voces superpuestas heading');
  const padoruOverlap=await padoruPane.locator('.colored-lyrics p').nth(1).screenshot({path:resolve(out,device+'-halloween-padoru-interleaved.png')});

  assert.ok(!await originalPane.isVisible(),'Original division should be hidden initially');
  await page.locator('#halloween-original').check();
  assert.ok(await originalPane.isVisible(),'Original distribution must become visible');

  assert.equal(await originalPane.locator('.overlap-response-line').count(),5,'original also shows five callouts in time');
  const allTone=await originalPane.locator('.colored-lyrics .color-part[title="Todas"]').first().evaluate(el=>getComputedStyle(el).color);
  assert.equal(allTone,'rgb(240, 243, 255)','all four voices use neutral color, not reference-video orange');
  assert.equal(await originalPane.locator('.colored-lyrics p').last().locator('.color-part').last().getAttribute('title'),'Todas','Ah ah is sung by all four');
  await originalPane.locator('.colored-lyrics p').nth(1).screenshot({path:resolve(out,device+'-halloween-original-interleaved.png')});

  assert.ok(!await padoruPane.isVisible(),'Padoru must hide when original is selected');
  assert.ok((await originalPane.innerText()).includes('Yozora Mel'),'Original cast must be identified');
  await page.locator('#halloween-padoru').check();
  assert.ok(await padoruPane.isVisible(),'Padoru distribution must be restored');
  assert.ok(!await originalPane.isVisible(),'Original must hide again');
  assert.ok((await padoruPane.innerText()).includes('Mek'),'Padoru singer legend must be preserved');
  console.log(device+' Halloween original/Padoru toggle verified');
  // Real navigation, rather than just independent document renders.
  await page.goto(origin+'/music/songs/?lang=es',{waitUntil:'domcontentloaded'});
  const calls=[];page.on('request',r=>{if(r.url().includes('/music/data/'))calls.push(r.url())});
  const initial=await page.evaluate(()=>{window.__musicDocument=Math.random();return window.__musicDocument});
  await page.locator('#search').fill('blue spirit');
  await page.locator('#list').click();
  await page.locator('#songs .song:not([hidden]) > a').first().click();
  await page.locator('.music-overlay.is-open #music-detail-content').waitFor();
  const overlay=page.locator('.music-overlay-panel');
  assert.equal(await page.evaluate(()=>window.__musicDocument),initial,'opening navigated document');
  assert.ok(page.url().endsWith('/music/songs/blue-spirit/'));
  assert.equal(calls.filter(u=>u.includes('/song/blue-spirit.json')).length,1);
  assert.equal(await page.locator('#search').inputValue(),'blue spirit');
  assert.ok(await page.locator('#songs').evaluate(n=>n.classList.contains('list')));
  assert.ok(await overlay.evaluate(n=>Math.abs(n.getBoundingClientRect().width-innerWidth)<2));
  await overlay.locator('.version-options a').filter({hasText:'2024'}).click();
  await page.locator('#music-detail-content[data-version="en"]').waitFor();
  assert.equal(await page.evaluate(()=>window.__musicDocument),initial,'version navigated document');
  await page.evaluate(()=>{window.__player=document.querySelector('.music-overlay .video-stage')});
  await overlay.locator('.lyric-options a').filter({hasText:'En paralelo'}).first().click();
  await overlay.locator('.parallel-pairs').waitFor();
  assert.ok(await overlay.locator('.parallel-pairs .color-part').count());
  assert.ok(await page.evaluate(()=>window.__player===document.querySelector('.music-overlay .video-stage')),'player remounted on lyric change');
  assert.equal(await page.evaluate(()=>window.__musicDocument),initial);
  assert.ok(page.url().endsWith('/music/songs/blue-spirit/'));
  assert.equal(calls.filter(u=>u.includes('/song/blue-spirit.json')).length,1);
  await page.screenshot({path:resolve(out,device+'-overlay-parallel.png'),fullPage:false});
  await overlay.locator('.music-detail-langs a').filter({hasText:'EN'}).click();
  await page.locator('#music-detail-content[data-locale="en"]').waitFor();
  assert.equal(await page.evaluate(()=>window.__musicDocument),initial);
  await page.keyboard.press('Escape');
  await page.locator('.music-overlay.is-open').waitFor({state:'hidden'});
  assert.equal(await page.locator('#search').inputValue(),'blue spirit');
  assert.ok(await page.locator('#songs').evaluate(n=>n.classList.contains('list')));
  assert.equal(await page.evaluate(()=>document.documentElement.lang),'en');
  assert.ok(page.url().endsWith('/music/songs/'));
  assert.equal(calls.filter(u=>u.includes('/song/blue-spirit.json')).length,1);
  assert.equal(await page.evaluate(()=>localStorage.getItem('kgblaze.locale.v1')),'en');
  assert.equal(await page.evaluate(()=>window.__musicDocument),initial);
  await page.goForward();
  await page.locator('.music-overlay.is-open').waitFor();
  await page.goBack();
  await page.locator('.music-overlay.is-open').waitFor({state:'hidden'});
  assert.equal(await page.evaluate(()=>window.__musicDocument),initial);
  console.log(device+' overlay: document, filter, layout, lyric colors, player and history preserved');
  await page.goto(origin+'/music/songs/?lang=es',{waitUntil:'domcontentloaded'});
  const series=page.locator('#series'), aff=page.locator('#affiliation'), visible=page.locator('#songs .song:not([hidden])');
  for(const family of ['Azur Lane','Kantai Collection','High School Fleet','Arpeggio of Blue Steel','Pokémon','Kuma Kuma Kuma Bear','Love Live!','hololive','Madoka Magica','Oregairu','Masamune-kun’s Revenge','GRIDMAN UNIVERSE','Fate/series','Formula 1','Pan American Games']){
    const count=songs.filter(s=>workFamilies(s).includes(family)).length;
   await series.selectOption(family);assert.equal(await visible.count(),count,family);
   if(['Azur Lane','Kantai Collection','High School Fleet','Arpeggio of Blue Steel'].includes(family))assert.equal(await visible.filter({hasText:'Melodía del Océano'}).count(),1);
  }
  for(const [family,slug,caption,heading] of [['Formula 1','el-nano','Fórmula 1','Fórmula 1 · Fernando Alonso'],['Pan American Games','el-mismo-sol','Juegos Panamericanos','Juegos Panamericanos Guadalajara 2011']]){
   await series.selectOption(family);assert.equal(await visible.count(),1);assert.equal(await visible.locator('.work').textContent(),caption);await visible.locator('a').first().click();await page.locator('.music-overlay.is-open').waitFor();assert.equal(await page.locator('.music-overlay .detail-title .eyebrow').textContent(),heading);assert.ok(page.url().endsWith('/music/songs/'+slug+'/'));await page.keyboard.press('Escape');await page.locator('.music-overlay.is-open').waitFor({state:'hidden'});assert.equal(await series.inputValue(),family);
  }
  await series.selectOption('hololive');for(const [branch,count] of [['holo-en',7],['holo-jp',4],['holo-id',1]]){await aff.selectOption(branch);assert.equal(await visible.count(),count);assert.equal(await visible.filter({hasText:'Shiny Smily Story'}).count(),1);}
  await series.selectOption('Love Live!');await aff.selectOption('ll-nijigasaki');assert.equal(await visible.count(),3);await aff.selectOption('ll-muse');assert.equal(await visible.count(),2);
  await series.selectOption('Azur Lane');await visible.filter({hasText:'graphite/diamond'}).locator('a').first().click();await page.locator('.music-overlay.is-open').waitFor();assert.match(await page.locator('.music-overlay .detail-title .eyebrow').textContent(),/Azur Lane The Animation/);
  await page.keyboard.press('Escape');await page.locator('.music-overlay.is-open').waitFor({state:'hidden'});assert.equal(await series.inputValue(),'Azur Lane');assert.equal(await visible.count(),songs.filter(s=>workFamilies(s).includes('Azur Lane')).length);
  await page.locator('#clear').click();
  await page.locator('#songs a[href="/music/songs/"][data-music-intent]').filter({hasText:"μ's"}).first().click();
  await page.waitForFunction(()=>document.getElementById('affiliation').value==='ll-muse');
  assert.equal(await visible.count(),2);
  await page.locator('#clear').click();
  await page.goto(origin+'/music/songs/?search=Padoru',{waitUntil:'domcontentloaded'});assert.equal(await visible.count(),7);assert.equal(await page.locator('#search').inputValue(),'Padoru');await visible.filter({hasText:'Beginners Rock'}).locator('a').first().click();await page.locator('.music-overlay.is-open').waitFor();await page.locator('.music-overlay .pk-tag').filter({hasText:'Padoru'}).first().click();await page.locator('.music-overlay.is-open').waitFor({state:'hidden'});assert.equal(await visible.count(),7);await page.locator('#clear').click();
  await page.goto(origin+'/music/songs/?lang=es',{waitUntil:'domcontentloaded'});await page.locator('#search').fill('Kaze no Uta');await visible.locator('a').first().click();await page.locator('.music-overlay.is-open').waitFor();const flow=page.locator('.music-overlay');assert.equal(await flow.locator('.lyric-choice').count(),3);await flow.locator('.lyric-choice').filter({hasText:/^INNOSENSE$/}).click();await flow.locator('.lyric-choice.selected').filter({hasText:/^INNOSENSE$/}).waitFor();assert.match(await flow.locator('.lyrics').innerText(),/El rumbo seguirá/);assert.doesNotMatch(await flow.locator('.lyrics').innerText(),/Un camino más/);await flow.locator('.lyric-choice').filter({hasText:/^Kaze no Uta \+ INNOSENSE$/}).click();await flow.locator('.lyric-track-heading').filter({hasText:'INNOSENSE'}).waitFor();assert.equal(await flow.locator('.lyric-track-heading').count(),2);assert.equal(await flow.locator('.parallel-columns,.parallel-pairs').count(),0);await page.keyboard.press('Escape');await page.locator('.music-overlay.is-open').waitFor({state:'hidden'});
  console.log(device+' editorial franchise filters, multi-membership, Padoru tag and FLOW selector verified');
  await page.locator('.langs a').filter({hasText:'EN'}).click();await page.waitForFunction(()=>document.documentElement.lang==='en');
  await page.goto(origin+'/departures/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.documentElement.lang==='en');
  await page.locator('[data-lang="ja"]:visible').first().click();
  await page.waitForFunction(()=>document.documentElement.lang==='ja');
  assert.ok(page.url().endsWith('/departures/'));
  assert.equal(await page.evaluate(()=>localStorage.getItem('kgblaze.locale.v1')),'ja');
  await page.goto(origin+'/music/songs/blue-spirit/',{waitUntil:'domcontentloaded'});
  await page.locator('#music-detail-content[data-locale="ja"]').waitFor();
  assert.ok(page.url().endsWith('/music/songs/blue-spirit/'));
  await page.goto(origin+'/music/songs/blue-spirit/?lang=es&version=en&lyric=en&compare=es',{waitUntil:'domcontentloaded'});
  await page.locator('#music-detail-content[data-version="en"] .parallel-pairs').waitFor();
  assert.ok(page.url().endsWith('/music/songs/blue-spirit/'));
  console.log(device+' shared locale and legacy link migration verified');
  await page.close();
 }
 await import('node:fs/promises').then(fs=>fs.writeFile(resolve(out,'report.json'),JSON.stringify(report,null,2)));
 console.log('Visual audit: 6 catalogs, '+songs.length*6+' detail views, '+songs.length*6+' square cards');
}finally{await browser.close();await new Promise(r=>server.close(r));}
