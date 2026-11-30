import {TIMELINE_EVENTS} from './timeline-data.mjs';
import {renderTimelineCard,TIMELINE_CARD_CSS} from './timeline-page.mjs';
import {KG_CHROME_LABELS_V1} from './site-chrome-contract.mjs';
import {V05_CSS,V05_VIEWS} from './partnerships-v05-template.mjs';
const slugs=['rebel-mix','libro-vida','el-limbo','adashima','sueno-liminal'];
export const PARTNERSHIP_PATHS=new Set(['/partnerships/','/partnerships/portfolio/',...slugs.map(x=>'/partnerships/portfolio/'+x+'/')]);
export const PARTNERSHIP_HERO_ASSETS=new Set(['/partnerships/assets/hero-male.webp','/partnerships/assets/hero-female.webp','/partnerships/assets/adashima-v1-ch1.png','/partnerships/assets/libro-vida/certificado-publico.webp','/partnerships/assets/el-limbo/still-06.webp']);
const langs=['es','en','ja'];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const local=(es,en,ja)=>'<span data-en="'+esc(en)+'" data-es="'+esc(es)+'" data-ja="'+esc(ja)+'">'+esc(es)+'</span>';
const projectTimelineTitles={'rebel-mix':['Only one yell'],'libro-vida':['El libro de la vida · Gira por España'],'el-limbo':['El limbo · Producción','El limbo · Avant-première','El limbo · Estreno en el canal'],adashima:['AdaShima and Chill'],'sueno-liminal':['Sueño Liminal']};
const eventLoc=x=>local(...(Array.isArray(x)?x:[x,x,x]));
function portfolioTimeline(slug){const names=projectTimelineTitles[slug]||[];return TIMELINE_EVENTS.filter(e=>names.includes(Array.isArray(e.title)?e.title[0]:e.title)).map(e=>renderTimelineCard({...e,d:(Array.isArray(e.d)?e.d:[e.d,e.d,e.d]).map((x,i)=>String(x).includes(e.y)?x:i===2?e.y+'年・'+x:x+' · '+e.y)},eventLoc,e=>eventLoc(e.title),()=>'<a class="journey-action" href="/about/timeline/">'+local('Ver trayectoria ›','View timeline ›','歩みを見る ›')+'</a>')).join('')}
const localizedAria={"Contenido de Partnerships":["Contenido de Colaboraciones","Partnerships contents","コラボレーションの目次"],"Breadcrumb":["Ruta de navegación","Breadcrumb","パンくずリスト"],"Certificate":["Certificado","Certificate","証明書"],"Zoom out":["Alejar","Zoom out","縮小"],"Reset zoom":["Restablecer zoom","Reset zoom","拡大率をリセット"],"Zoom in":["Acercar","Zoom in","拡大"],"Ver fotograma / View film still / 場面写真を見る":["Ver fotograma","View film still","場面写真を見る"],"Language":["Idiomas","Languages","言語"]};
const subjects=['Propuesta de colaboración | KGBlaze','Collaboration proposal | KGBlaze','コラボレーションのご提案 | KGBlaze'];
const part=(h,re)=>{const m=h.match(re);if(!m)throw Error('Partnerships chrome missing');return m[0]};
const num=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
const fmt=(v,d=0)=>new Intl.NumberFormat('en-US',{maximumFractionDigits:d}).format(v);
// Multiple visible cards can clamp to the same scroll position. Keep only distinct stops.
export function carouselStops(offsets,max){
 const cap=Math.max(0,max),out=[];
 offsets.forEach((offset,index)=>{const x=Math.max(0,Math.min(cap,offset));if(!out.length||x-out[out.length-1].x>1)out.push({x,index});});
 return out;
}
export function nearestCarouselStop(stops,left){let best=0;for(let i=1;i<stops.length;i++)if(Math.abs(stops[i].x-left)<Math.abs(stops[best].x-left))best=i;return best;}
const metric=(value,label)=>'<div class="metric"><strong>'+esc(value)+'</strong><span>'+label+'</span></div>';
const jpDate=s=>s.replace(/^(\d{4})-(\d{2})-(\d{2})$/,(_,y,m,d)=>y+'年'+Number(m)+'月'+Number(d)+'日');
const period=(s,e)=>'<p class="period-label">'+local('Periodo: '+s+' — '+e,'Period: '+s+' — '+e,'集計期間：'+jpDate(s)+'〜'+jpDate(e))+'</p>';
const unavailable=()=>'<p class="period-label">'+local('Datos temporalmente no disponibles.','Data temporarily unavailable.','現在データを取得できません。')+'</p>';
const same=(a,b)=>a&&b&&a.start===b.start&&a.end===b.end;
const pct=n=>Number.isFinite(n)&&n>=0&&n<=100;
// The numeric label always uses the true share. Only the visual axis is rescaled.
export function geographyScale(values){return Math.min(100,Math.max(5,Math.ceil(Math.max(0,...values.filter(pct))/5)*5));}
const bar=(label,n,scale=100)=>pct(n)?'<div class="bar-row"><span>'+label+'</span><i aria-hidden="true" style="--v:'+Math.min(100,n/scale*100).toFixed(3)+'%"></i><b>'+fmt(n,1)+'%</b></div>':'';
const countryLabel=code=>{
 if(!/^[A-Z]{2}$/.test(code))return '';
 const flag=String.fromCodePoint(...Array.from(code,c=>127397+c.charCodeAt(0)));
 const name=l=>{try{return new Intl.DisplayNames([l],{type:'region'}).of(code)||code}catch{return code}};
 return local(flag+' '+name('es'),flag+' '+name('en'),flag+' '+name('ja'));
};
function youtube(a){
 const y=a?.youtube,r=y?.annual;let rows='';
 if(num(y?.subscribers))rows+=metric(fmt(y.subscribers),local('Suscriptores','Subscribers','チャンネル登録者数'));
 if(r){
  if(num(r.views))rows+=metric(fmt(r.views),local('Visualizaciones · últimos 365 días','Views · last 365 days','視聴回数・直近365日'));
  if(num(r.minutes))rows+=metric(fmt(r.minutes/60,1)+' h',local('Horas de reproducción · últimos 365 días','Watch time (hours) · last 365 days','総再生時間（時間）・直近365日'));
  if(num(r.averageSeconds)){const sec=Math.floor(r.averageSeconds);rows+=metric(Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0'),local('Duración media de visualización','Average view duration','平均視聴時間'));}
 }
 let geography='',demographics='';
 if(same(r,y?.countryPeriod)&&Array.isArray(y.country)&&r.views>0){
  const c=y.country.filter(x=>/^[A-Z]{2}$/.test(x.code)&&num(x.views)&&x.views<=r.views),mx=c.find(x=>x.code==='MX'),other=c.filter(x=>x.code!=='MX').slice(0,5);
  const scale=geographyScale(other.map(c=>c.views/r.views*100));
  let emphasis='';
  if(mx){emphasis='<div><b>'+fmt(mx.views/r.views*100,1)+'%</b><span>'+local('de las vistas anuales','of annual views','年間視聴回数の割合')+'</span></div>';
   if(num(mx.minutes)&&r.minutes>0&&mx.minutes<=r.minutes)emphasis+='<div><b>'+fmt(mx.minutes/r.minutes*100,1)+'%</b><span>'+local('del tiempo de reproducción anual','of annual watch time','年間総再生時間の割合')+'</span></div>';}
  geography='<div class="geo"><strong>'+local('Distribución geográfica','Audience geography','視聴者の地域')+'</strong><div class="yt-geography">'+(mx?'<div class="mx-column"><strong>'+countryLabel('MX')+'</strong><div class="country-emphasis">'+emphasis+'</div></div>':'')+(other.length?'<div class="yt-other-countries"><strong>'+local('Otros países principales','Other leading countries','その他の主な視聴国')+'</strong>'+other.map(c=>bar(countryLabel(c.code),c.views/r.views*100,scale)).join('')+'</div>':'')+'</div><p class="partial-note">'+local('Los porcentajes de vistas se calculan sobre el total. La distribución geográfica puede ser parcial.','View percentages are based on total views. Geographic data may be incomplete.','視聴回数の割合は総視聴回数に基づいています。地域別データは一部のみ表示される場合があります。')+'</p></div>';
 }
 if(y?.demographicPeriod){
  let d='';if(num(y.ages?.['age18-24'])&&num(y.ages?.['age25-34']))d+=bar(local('18–34 años','Ages 18–34','18〜34歳'),y.ages['age18-24']+y.ages['age25-34']);
  if(num(y.genders?.male))d+=bar(local('Masculino','Male','男性'),y.genders.male);
  if(num(y.genders?.female))d+=bar(local('Femenino','Female','女性'),y.genders.female);
  if(d)demographics='<div class="geo"><strong>'+local('Demografía','Audience demographics','視聴者属性')+'</strong>'+d+period(y.demographicPeriod.start,y.demographicPeriod.end)+'</div>';
 }
 return {metrics:rows?'<div class="metrics">'+rows+'</div>'+(r?period(r.start,r.end):''):unavailable(),geo:geography+demographics};
}
const titleMap={home:['Colaboraciones','Partnerships','コラボレーション'],portfolio:['Portafolio','Portfolio','ポートフォリオ'],'project/rebel-mix':['Rebel Mix','Rebel Mix','Rebel Mix'],'project/libro-vida':["El libro de la vida","The Book of Life","ブック・オブ・ライフ ～マノロの数奇な冒険～"],'project/el-limbo':['El limbo','Limbo','Limbo'],'project/adashima':['AdaShima and Chill','AdaShima and Chill','AdaShima and Chill'],'project/sueno-liminal':['Sueño Liminal','Liminal Dream','Sueño Liminal']};
export function partnershipsPage(home,locale='es',route=false,audience={}){
 const lang=langs.includes(locale)?locale:'es',i=langs.indexOf(lang),path=route===true?'/partnerships/portfolio/':typeof route==='string'?route:'/partnerships/';
 const key=path==='/partnerships/'?'home':path==='/partnerships/portfolio/'?'portfolio':'project/'+path.split('/').filter(Boolean).at(-1);
 let body=V05_VIEWS[key];if(!body)throw Error('Unknown Partnerships route');
 body=body.replace(/<div class="portfolio-timeline" data-timeline-project="([^"]+)"><\/div>/,(_,slug)=>'<div class="portfolio-timeline journey-content">'+portfolioTimeline(slug)+'</div>');
 const y=youtube(audience);
 body=body.replace('<div id="YT_METRICS_SLOT"></div>',y.metrics).replace('<div id="YT_GEO_SLOT"></div>',y.geo).replace('<div id="TW_FOLLOWERS_SLOT"></div>',num(audience?.twitch?.followers)?metric(fmt(audience.twitch.followers),local('Seguidores','Followers','フォロワー数')):unavailable());
 const labels=Object.fromEntries(langs.map((x,j)=>[x,{...KG_CHROME_LABELS_V1[x],musicNav:KG_CHROME_LABELS_V1[x].music,communityNav:KG_CHROME_LABELS_V1[x].community,music:KG_CHROME_LABELS_V1[x].music.replace(/ ▾$/,''),community:KG_CHROME_LABELS_V1[x].community.replace(/ ▾$/,''),back:['← Volver','← Back','← 戻る'][j]}]));
 const chrome=s=>s.replace(/href="#(travel|community)"/g,'href="/#$1"').replace(/(data-i18n="([^"]+)">)[^<]*(?=<)/g,(m,p,k)=>labels[lang][k]?p+esc(labels[lang][k]):m).replace(/(data-lang="(es|en|ja)" aria-pressed=")(true|false)"/g,(_,p,k)=>p+String(k===lang)+'"');
 const header=chrome(part(home,/<header>[\s\S]*?<\/header>/)),rail=part(home,/<aside class="social"[\s\S]*?<\/aside>/),bottom=part(home,/<div class="social-bottom"[\s\S]*?<\/div>/),drawer=chrome(part(home,/<div class="overlay"[\s\S]*?<\/nav><\/div>/)),menu=part(home,/<button class="menu-trigger"[\s\S]*?<\/button>/),footer=part(home,/<footer class="kg-clean-footer"[\s\S]*?<\/footer>/),style=part(home,/<style>[\s\S]*?<\/style>/);
 if(key==='home')body=body.replace(/(<h1>[\s\S]*?<\/h1>)/,'<div class="partnerships-title-row">$1'+menu+'</div>');
 else if(key==='portfolio')body=body.replace(/(<h1[^>]*>[\s\S]*?<\/h1>)/,'<div class="portfolio-title-row">$1'+menu+'</div>');
 else body=body.replace(/(<div class="breadcrumb"[^>]*>[\s\S]*?<\/div>)/,'$1'+menu);
 body=body.replace(/(<span data-en="([^"]*)" data-es="([^"]*)" data-ja="([^"]*)">)[^<]*(<\/span>)/g,(_,p,en,es,ja,end)=>p+({es,en,ja}[lang])+end);
 body=body.replace(/aria-label="([^"]+)"/g,(whole,key)=>localizedAria[key]?'aria-label="'+esc(localizedAria[key][i])+'" data-aria-key="'+esc(key)+'"':whole);
 if(lang==='ja')body=body.replace('data-ja-only="" hidden=""','data-ja-only=""');
 if(key==='home')body=body.replace(/aria-label="El libro de la vida" data-i="1"/,'aria-label="'+esc(titleMap['project/libro-vida'][i])+'" data-i="1"').replace(/aria-label="El limbo" data-i="2"/,'aria-label="'+esc(titleMap['project/el-limbo'][i])+'" data-i="2"');
 body=body.replace(/mailto:drago68575@gmail\.com\?subject=[^"]+/,'mailto:drago68575@gmail.com?subject='+encodeURIComponent(subjects[i]));
 const data=JSON.stringify({labels,subjects,localizedAria,titles:titleMap[key],featuredTitles:[titleMap['project/rebel-mix'],titleMap['project/libro-vida'],titleMap['project/el-limbo'],titleMap['project/adashima'],titleMap['project/sueno-liminal']]}).replace(/</g,'\\u003c');
 const js=carouselStops.toString()+'\n'+nearestCarouselStop.toString()+'\n'+String.raw`(()=>{const d=JSON.parse(document.getElementById('p-loc').textContent),langs=['es','en','ja'],key='kgblaze.locale.v1',u=new URL(location.href);
 const localizeAria=(root,l)=>{const i=langs.indexOf(l);root.querySelectorAll('[data-aria-key]').forEach(e=>{const a=d.localizedAria[e.dataset.ariaKey];if(a)e.setAttribute('aria-label',a[i])})};
 const readSharedLocale=()=>{try{const l=localStorage.getItem(key);if(langs.includes(l))return l}catch{}return document.cookie.split(';').map(x=>x.trim()).find(x=>x.startsWith('kgblaze_lang='))?.split('=')[1]};
 const setLang=(l,persist=true)=>{const i=langs.indexOf(l);if(i<0)return;document.documentElement.lang=l;localizeAria(document,l);const activeProject=document.querySelector('.project-overlay[open] .view');const slug=(activeProject?.id||'').split('/').at(-1);const projectIndex=['rebel-mix','libro-vida','el-limbo','adashima','sueno-liminal'].indexOf(slug);document.title=(projectIndex>=0?d.featuredTitles[projectIndex][i]:d.titles[i])+' | KGBlaze';document.querySelectorAll('[data-es][data-en][data-ja]').forEach(e=>e.textContent=e.dataset[l]);document.querySelectorAll('[data-i18n]').forEach(e=>{if(d.labels[l][e.dataset.i18n])e.textContent=d.labels[l][e.dataset.i18n]});document.querySelectorAll('[data-lang]').forEach(e=>e.setAttribute('aria-pressed',String(e.dataset.lang===l)));document.querySelectorAll('[data-project-lang]').forEach(e=>e.setAttribute('aria-pressed',String(e.dataset.projectLang===l)));document.querySelectorAll('.project-overlay .project-close').forEach(e=>e.textContent=['‹ Volver al portafolio','‹ Back to portfolio','‹ ポートフォリオに戻る'][i]);document.querySelectorAll('.gallery-dialog').forEach(e=>{e.setAttribute('aria-label',['Galería','Gallery','ギャラリー'][i]);e.querySelector('[data-gallery-action="close"]').textContent=['Cerrar','Close','閉じる'][i];e.querySelector('[data-gallery-action="prev"]').setAttribute('aria-label',['Imagen anterior','Previous image','前の画像'][i]);e.querySelector('[data-gallery-action="next"]').setAttribute('aria-label',['Imagen siguiente','Next image','次の画像'][i])});document.querySelectorAll('[data-ja-only]').forEach(e=>e.hidden=l!=='ja');const a=document.getElementById('contact-email');if(a)a.href='mailto:drago68575@gmail.com?subject='+encodeURIComponent(d.subjects[i]);const menu=document.getElementById('menu-open');if(menu)menu.setAttribute('aria-label',['Abrir menú lateral','Open side menu','サイドメニューを開く'][i]);document.querySelectorAll('#featured-dots button[data-i]').forEach(b=>{const names=d.featuredTitles[Number(b.dataset.i)];if(names)b.setAttribute('aria-label',names[i])});document.querySelectorAll('[data-dir]').forEach(b=>b.setAttribute('aria-label',Number(b.dataset.dir)<0?['Anterior','Previous','前へ'][i]:['Siguiente','Next','次へ'][i]));const epic=document.getElementById('epic-copy');if(epic)epic.title=['Copiar código PADORU','Copy code PADORU','コード PADORU をコピー'][i];if(persist){try{localStorage.setItem(key,l)}catch{}try{document.cookie='kgblaze_lang='+l+'; Path=/; Max-Age=31536000; SameSite=Lax'}catch{}}const current=new URL(location.href);if(current.searchParams.has('lang')){current.searchParams.delete('lang');history.replaceState(history.state,'',current.href)}};
 let selected=u.searchParams.get('lang');const explicit=langs.includes(selected);if(!explicit)selected=readSharedLocale();setLang(langs.includes(selected)?selected:document.documentElement.lang,explicit||!langs.includes(readSharedLocale()));document.querySelectorAll('[data-lang]').forEach(e=>e.addEventListener('click',()=>setLang(e.dataset.lang)));
 const syncLocale=()=>{const l=readSharedLocale();if(langs.includes(l)&&l!==document.documentElement.lang)setLang(l,false)};
 window.addEventListener('storage',e=>{if(e.key===key||e.key===null)syncLocale()});window.addEventListener('pageshow',syncLocale);document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncLocale()});
 const overlay=document.getElementById('menu-overlay'),open=document.querySelector('.menu-trigger');const toggle=v=>{overlay?.classList.toggle('open',v);overlay?.setAttribute('aria-hidden',String(!v));document.querySelector('.p-surface:not(.project-overlay) .menu-trigger')?.setAttribute('aria-expanded',String(v));};document.addEventListener('click',e=>{if(e.target.closest('.p-surface:not(.project-overlay) .menu-trigger'))toggle(true)});document.getElementById('menu-back')?.addEventListener('click',()=>toggle(false));overlay?.addEventListener('click',e=>{if(e.target===overlay)toggle(false)});document.addEventListener('keydown',e=>{if(e.key==='Escape')toggle(false)});
 const track=document.getElementById('featured-track'),dots=[...document.querySelectorAll('#featured-dots button')],arrows=[...document.querySelectorAll('[data-dir]')];
 if(track){const cards=[...track.children];let stops=[],pending=null;const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
 const refresh=()=>{const rect=track.getBoundingClientRect(),left=track.scrollLeft;stops=carouselStops(cards.map(c=>c.getBoundingClientRect().left-rect.left-track.clientLeft+left),track.scrollWidth-track.clientWidth);pending=null;dots.forEach((b,i)=>{b.hidden=!stops.some(s=>s.index===i)});update()};
 const update=()=>{if(!stops.length)return;const i=nearestCarouselStop(stops,track.scrollLeft);if(pending!==null&&Math.abs(stops[pending].x-track.scrollLeft)<=2)pending=null;const selected=pending??i;dots.forEach((b,j)=>b.setAttribute('aria-current',String(j===stops[selected].index)));arrows.forEach(b=>b.disabled=Number(b.dataset.dir)<0?selected===0:selected===stops.length-1)};
 const go=i=>{if(!stops.length)return;pending=Math.max(0,Math.min(stops.length-1,i));track.scrollTo({left:stops[pending].x,behavior:reduced()?'instant':'smooth'});update()};
 track.addEventListener('scroll',update,{passive:true});track.addEventListener('scrollend',()=>{pending=null;update()});for(const event of ['pointerdown','wheel','touchstart'])track.addEventListener(event,()=>{pending=null},{passive:true});
 dots.forEach(b=>b.addEventListener('click',()=>{const i=stops.findIndex(s=>s.index===+b.dataset.i);if(i>=0)go(i)}));arrows.forEach(b=>b.addEventListener('click',()=>go((pending??nearestCarouselStop(stops,track.scrollLeft))+Number(b.dataset.dir))));
 refresh();if(typeof ResizeObserver==='function'){const ro=new ResizeObserver(refresh);ro.observe(track);cards.forEach(c=>ro.observe(c))}else window.addEventListener('resize',refresh);}
 // Keep server-rendered final values visible without JS. Animate each panel once when visible.
 const panels=[...document.querySelectorAll('#audience .platform')],motion=matchMedia('(prefers-reduced-motion: reduce)');
 function animatePanel(panel){if(motion.matches)return;const entries=[...panel.querySelectorAll('.metric strong,.country-emphasis b,.bar-row b,.engagement-value')].map(el=>{const end=el.textContent.trim();let make;const time=end.match(/^(\d+):(\d{2})$/);if(time){const target=Number(time[1])*60+Number(time[2]);make=p=>{const n=Math.floor(target*p);return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')}}else{const m=end.match(/^([\d,]+(?:\.\d+)?)(.*)$/);if(!m)return null;const target=Number(m[1].replace(/,/g,'')),dec=(m[1].split('.')[1]||'').length;make=p=>new Intl.NumberFormat('en-US',{minimumFractionDigits:dec,maximumFractionDigits:dec,useGrouping:m[1].includes(',')}).format(target*p)+m[2]}return {el,end,make}}).filter(Boolean);
 const bars=[...panel.querySelectorAll('.bar-row i')].map(el=>({el,target:parseFloat(el.style.getPropertyValue('--v'))})).filter(x=>Number.isFinite(x.target));if(!entries.length&&!bars.length)return;entries.forEach(x=>{x.el.setAttribute('aria-label',x.end);x.el.textContent=x.make(0)});bars.forEach(x=>x.el.style.setProperty('--p-progress','0%'));let started=null;const frame=t=>{if(started===null)started=t;const p=motion.matches?1:Math.min(1,(t-started)/1000),e=1-Math.pow(1-p,3);entries.forEach(x=>x.el.textContent=p===1?x.end:x.make(e));bars.forEach(x=>{if(p===1)x.el.style.removeProperty('--p-progress');else x.el.style.setProperty('--p-progress',x.target*e+'%')});if(p<1)requestAnimationFrame(frame)};requestAnimationFrame(frame)}
 if(typeof IntersectionObserver==='function'&&!motion.matches){const observer=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){observer.unobserve(e.target);animatePanel(e.target)}}),{threshold:0.12});panels.forEach(p=>observer.observe(p))}

 // Portfolio: viewport-level modal, stable listing, one history entry per visit.
 const filtersActive=new Set();
 function applyFilters(){const root=document.getElementById('portfolio');if(!root)return;root.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter==='all'?!filtersActive.size:filtersActive.has(b.dataset.filter))));root.querySelectorAll('.project-card[data-tags]').forEach(c=>c.hidden=filtersActive.size>0&&!c.dataset.tags.split('|').some(t=>filtersActive.has(t)))}
 document.addEventListener('click',e=>{const b=e.target.closest('#portfolio [data-filter]');if(!b)return;const k=b.dataset.filter;if(k==='all')filtersActive.clear();else if(filtersActive.has(k))filtersActive.delete(k);else filtersActive.add(k);applyFilters()});
 const base='/partnerships/portfolio/',isProject=u=>u.origin===location.origin&&/^\/partnerships\/portfolio\/(?:rebel-mix|libro-vida|el-limbo|adashima|sueno-liminal)\/$/.test(u.pathname);
 const current=new URL(location.href);
 if(current.pathname===base){
  const surface=document.querySelector('.p-surface'),initial=surface.querySelector('.view'),wrap=document.createElement('dialog');
  wrap.className='p-surface project-overlay';wrap.setAttribute('aria-labelledby','portfolio-overlay-title');wrap.innerHTML='<div class="project-overlay-panel" tabindex="-1"></div>';document.body.append(wrap);
  const panel=wrap.firstElementChild,cache=new Map(),inflight=new Map(),motion=matchMedia('(prefers-reduced-motion: reduce)');
  let activePath=null,fromList=false,focus=null,seq=0,listScroll=0,closeTimer=0;
  const listTitle=()=>['Portafolio','Portfolio','ポートフォリオ'][langs.indexOf(document.documentElement.lang)]+' | KGBlaze';
  const backLabel=()=>['‹ Volver al portafolio','‹ Back to portfolio','‹ ポートフォリオに戻る'][langs.indexOf(document.documentElement.lang)];
  function fetchView(path){if(cache.has(path))return Promise.resolve(cache.get(path));if(inflight.has(path))return inflight.get(path);const p=fetch(path,{credentials:'same-origin'}).then(r=>{if(!r.ok)throw Error('Portfolio HTTP '+r.status);return r.text()}).then(html=>{const doc=new DOMParser().parseFromString(html,'text/html'),node=doc.querySelector('.p-surface .view');if(!node)throw Error('Missing portfolio view');cache.set(path,node);return node}).finally(()=>inflight.delete(path));inflight.set(path,p);return p}
  function localizeView(node){const l=document.documentElement.lang;node.querySelectorAll('[data-es][data-en][data-ja]').forEach(x=>x.textContent=x.dataset[l]);localizeAria(node,l);return node}
  async function ensureList(){if(document.getElementById('portfolio'))return;const list=localizeView(document.importNode(await fetchView(base),true));if(!document.getElementById('portfolio'))surface.replaceChildren(list);applyFilters()}
  function titleFor(path){const n=['rebel-mix','libro-vida','el-limbo','adashima','sueno-liminal'].indexOf(path.split('/').filter(Boolean).at(-1));return d.featuredTitles[n][langs.indexOf(document.documentElement.lang)]+' | KGBlaze'}
  function render(node,path){
   clearTimeout(closeTimer);const was=wrap.open,view=localizeView(node);view.querySelectorAll('.menu-trigger').forEach(x=>x.remove());const h=view.querySelector('h1');h.id='portfolio-overlay-title';
   const controls=document.createElement('div');controls.className='project-overlay-controls';const back=document.createElement('button');back.type='button';back.className='project-close';back.textContent=backLabel();back.addEventListener('click',requestClose);controls.append(back);
   const language=document.createElement('nav');language.className='project-overlay-langs';language.dataset.ariaKey='Language';language.setAttribute('aria-label',d.localizedAria.Language[langs.indexOf(document.documentElement.lang)]);for(const l of langs){const b=document.createElement('button');b.type='button';b.textContent=l==='ja'?'JP':l.toUpperCase();b.dataset.projectLang=l;b.setAttribute('aria-pressed',String(l===document.documentElement.lang));b.addEventListener('click',()=>setLang(l));language.append(b)}controls.append(language);
   panel.replaceChildren(controls,view);panel.scrollTop=0;activePath=path;document.documentElement.classList.add('project-modal-open');document.body.classList.add('project-modal-open');if(!was){wrap.showModal();requestAnimationFrame(()=>requestAnimationFrame(()=>{if(activePath)wrap.classList.add('is-open')}))}else wrap.classList.add('is-open');panel.focus({preventScroll:true});document.title=titleFor(path)
  }
  async function show(path,mode){const ticket=++seq;try{const node=await fetchView(path);if(ticket!==seq)return;if(!activePath&&mode==='push'){focus=document.activeElement;listScroll=window.scrollY;fromList=true;history.replaceState({portfolioList:true},'',base)}if(mode==='push')history.pushState({portfolioOverlay:true,fromList},'',path);else if(mode==='replace')history.replaceState({portfolioOverlay:true,fromList},'',path);render(document.importNode(node,true),path)}catch(err){console.error(err);if(ticket===seq){const link=panel.querySelector('.project-close');if(link)link.focus()}}}
  function finishClose(){wrap.close();panel.replaceChildren();document.documentElement.classList.remove('project-modal-open');document.body.classList.remove('project-modal-open');window.scrollTo(0,listScroll);if(focus?.isConnected)focus.focus({preventScroll:true});focus=null}
  async function showList(mode){const ticket=++seq;try{await ensureList();if(ticket!==seq)return;activePath=null;fromList=false;if(mode!=='pop')history.replaceState({portfolioList:true},'',base);document.title=listTitle();wrap.classList.remove('is-open');clearTimeout(closeTimer);if(motion.matches||!wrap.open)finishClose();else closeTimer=setTimeout(()=>{if(!activePath)finishClose()},310)}catch(err){console.error(err);if(ticket===seq&&activePath)history.replaceState({portfolioOverlay:true,fromList:false},'',activePath)}}
  function requestClose(){if(!activePath)return;if(fromList){history.back()}else showList('replace')}
  wrap.addEventListener('cancel',e=>{e.preventDefault();requestClose()});
  document.addEventListener('click',e=>{const a=e.target.closest('a[href]');if(!a||e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||a.target==='_blank'||a.hasAttribute('download'))return;const u=new URL(a.href,location.href);if(isProject(u)&&(surface.contains(a)||wrap.contains(a))){e.preventDefault();show(u.pathname,activePath?'replace':'push')}else if(activePath&&wrap.contains(a)&&u.origin===location.origin&&u.pathname===base){e.preventDefault();requestClose()}});
  window.addEventListener('popstate',e=>{const u=new URL(location.href);if(isProject(u)){fromList=!!e.state?.fromList;show(u.pathname,'pop')}else if(u.pathname===base){showList('pop')}});
  history.replaceState({portfolioList:true},'',base);
 }


 // Shared in-place gallery: works in standalone project and the injected project dialog.
 let galleryState=null;
 function galleryClose(){if(!galleryState)return;const {dialog,focus}=galleryState;galleryState=null;dialog.close();dialog.remove();if(focus.isConnected)focus.focus({preventScroll:true})}
 function galleryStep(delta){if(!galleryState)return;const g=galleryState;g.index=(g.index+delta+g.images.length)%g.images.length;const source=g.images[g.index],target=g.dialog.querySelector('.gallery-image');target.src=source.currentSrc||source.src;target.alt=source.alt;g.dialog.querySelector('.gallery-status').textContent=(g.index+1)+' / '+g.images.length;}
 function galleryOpen(button){const root=button.closest('[data-gallery]'),buttons=[...root.querySelectorAll('[data-gallery-open]')],images=buttons.map(b=>b.querySelector('img'));if(!images.length)return;galleryClose();const dialog=document.createElement('dialog');dialog.className='gallery-dialog';dialog.setAttribute('aria-label',['Galería','Gallery','ギャラリー'][langs.indexOf(document.documentElement.lang)]);dialog.innerHTML='<div class="gallery-toolbar"><button type="button" data-gallery-action="close"></button><span class="gallery-status" aria-live="polite"></span></div><div class="gallery-stage"><button type="button" data-gallery-action="prev">‹</button><img class="gallery-image" draggable="false"><button type="button" data-gallery-action="next">›</button></div>';const i=langs.indexOf(document.documentElement.lang);dialog.querySelector('[data-gallery-action="close"]').textContent=['Cerrar','Close','閉じる'][i];dialog.querySelector('[data-gallery-action="prev"]').setAttribute('aria-label',['Imagen anterior','Previous image','前の画像'][i]);dialog.querySelector('[data-gallery-action="next"]').setAttribute('aria-label',['Imagen siguiente','Next image','次の画像'][i]);dialog.querySelectorAll('[data-gallery-action="prev"],[data-gallery-action="next"]').forEach(b=>b.hidden=images.length<2);root.append(dialog);galleryState={dialog,focus:button,images,index:buttons.indexOf(button)};galleryStep(0);dialog.addEventListener('cancel',e=>{e.preventDefault();e.stopPropagation();galleryClose()});dialog.addEventListener('click',e=>{if(e.target===dialog)galleryClose()});dialog.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();galleryStep(e.key==='ArrowLeft'?-1:1)}});dialog.showModal();dialog.querySelector('[data-gallery-action="close"]').focus()}
 document.addEventListener('click',e=>{const b=e.target.closest('[data-gallery-open],[data-gallery-action]');if(!b)return;if(b.hasAttribute('data-gallery-open'))galleryOpen(b);else if(b.dataset.galleryAction==='close')galleryClose();else if(b.dataset.galleryAction==='prev')galleryStep(-1);else if(b.dataset.galleryAction==='next')galleryStep(1)});

 // Certificate remains within the active project; never expose a PDF or a download action.
 let certFocus=null;
 document.addEventListener('click',e=>{const button=e.target.closest('[data-cert-action]');if(!button)return;const action=button.dataset.certAction,root=button.closest('.certificate-resource');if(!root)return;const dialog=root.querySelector('dialog'),image=dialog.querySelector('img'),scroll=dialog.querySelector('.certificate-scroll');
 const zoom=()=>Number(dialog.dataset.zoom||100);function setZoom(n){n=Math.max(50,Math.min(250,n));dialog.dataset.zoom=n;image.style.width=n+'%';dialog.querySelector('output').textContent=n+'%';dialog.querySelector('[data-cert-action="out"]').disabled=n<=50;dialog.querySelector('[data-cert-action="in"]').disabled=n>=250}
 if(action==='open'){certFocus=button;setZoom(100);dialog.showModal();scroll.scrollTop=0;scroll.scrollLeft=0;dialog.querySelector('[data-cert-action="close"]').focus()}
 else if(action==='close'){dialog.close();certFocus?.focus({preventScroll:true})}else if(action==='in')setZoom(zoom()+25);else if(action==='out')setZoom(zoom()-25);else if(action==='reset')setZoom(100);
 });
 document.addEventListener('cancel',e=>{if(e.target.matches('.certificate-dialog')){e.preventDefault();e.target.close();certFocus?.focus({preventScroll:true})}},true);
 document.addEventListener('contextmenu',e=>{if(e.target.closest('.certificate-resource img'))e.preventDefault()});

 document.querySelector('.hero-art')?.addEventListener('contextmenu',e=>e.preventDefault());document.getElementById('epic-copy')?.addEventListener('click',async()=>{let ok=false;try{await navigator.clipboard.writeText('PADORU');ok=true}catch{}const l=langs.indexOf(document.documentElement.lang);document.getElementById('epic-status').textContent=(ok?['Código copiado: PADORU','Code copied: PADORU','コードをコピーしました：PADORU']:['No se pudo copiar. Código: PADORU','Could not copy. Code: PADORU','コピーできませんでした。コード：PADORU'])[l]});})();`;
 return '<!doctype html><html lang="'+lang+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>'+esc(titleMap[key][i])+' | KGBlaze</title><link rel="stylesheet" href="/music/assets/typography-v1.css">'+style+'<style>'+TIMELINE_CARD_CSS+V05_CSS+'</style></head><body class="kg-partners">'+header+rail+'<div class="p-surface">'+body+'</div>'+footer+bottom+drawer+'<script type="application/json" id="p-loc">'+data+'</script><script>'+js+'</script></body></html>';
}
