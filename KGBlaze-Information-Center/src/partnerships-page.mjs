import {KG_CHROME_LABELS_V1} from './site-chrome-contract.mjs';
import {V05_CSS,V05_VIEWS} from './partnerships-v05-template.mjs';
const slugs=['rebel-mix','libro-vida','el-limbo','adashima','sueno-liminal'];
export const PARTNERSHIP_PATHS=new Set(['/partnerships/','/partnerships/portfolio/',...slugs.map(x=>'/partnerships/portfolio/'+x+'/')]);
export const PARTNERSHIP_HERO_ASSETS=new Set(['/partnerships/assets/hero-male.webp','/partnerships/assets/hero-female.webp']);
const langs=['es','en','ja'];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const local=(es,en,ja)=>'<span data-en="'+esc(en)+'" data-es="'+esc(es)+'" data-ja="'+esc(ja)+'">'+esc(es)+'</span>';
const subjects=['Propuesta de colaboración | KGBlaze','Collaboration proposal | KGBlaze','コラボレーションのご提案 | KGBlaze'];
const part=(h,re)=>{const m=h.match(re);if(!m)throw Error('Partnerships chrome missing');return m[0]};
const num=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
const fmt=(v,d=0)=>new Intl.NumberFormat('en-US',{maximumFractionDigits:d}).format(v);
const metric=(value,label)=>'<div class="metric"><strong>'+esc(value)+'</strong><span>'+label+'</span></div>';
const period=(s,e)=>'<p class="period-label">'+local('Periodo: '+s+' — '+e,'Period: '+s+' — '+e,'対象期間：'+s+'〜'+e)+'</p>';
const unavailable=()=>'<p class="period-label">'+local('Datos temporalmente no disponibles.','Data temporarily unavailable.','現在データを取得できません。')+'</p>';
const same=(a,b)=>a&&b&&a.start===b.start&&a.end===b.end;
const pct=n=>Number.isFinite(n)&&n>=0&&n<=100;
const bar=(label,n)=>pct(n)?'<div class="bar-row"><span>'+label+'</span><i style="--v:'+n.toFixed(3)+'%"></i><b>'+fmt(n,1)+'%</b></div>':'';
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
  let emphasis='';
  if(mx){emphasis='<div><b>'+fmt(mx.views/r.views*100,1)+'%</b><span>'+local('de las vistas anuales','of annual views','年間視聴回数の割合')+'</span></div>';
   if(num(mx.minutes)&&r.minutes>0&&mx.minutes<=r.minutes)emphasis+='<div><b>'+fmt(mx.minutes/r.minutes*100,1)+'%</b><span>'+local('del tiempo anual','of annual watch time','年間総再生時間の割合')+'</span></div>';}
  geography='<div class="geo"><strong>'+local('Distribución geográfica','Audience geography','視聴者の地域')+'</strong><div class="yt-geography">'+(mx?'<div class="mx-column"><strong>'+countryLabel('MX')+'</strong><div class="country-emphasis">'+emphasis+'</div></div>':'')+(other.length?'<div class="yt-other-countries"><strong>'+local('Otros países principales','Other leading countries','その他の主な視聴国')+'</strong>'+other.map(c=>bar(countryLabel(c.code),c.views/r.views*100)).join('')+'</div>':'')+'</div></div>';
 }
 if(y?.demographicPeriod){
  let d='';if(num(y.ages?.['age18-24'])&&num(y.ages?.['age25-34']))d+=bar(local('18–34 años','Ages 18–34','18〜34歳'),y.ages['age18-24']+y.ages['age25-34']);
  if(num(y.genders?.male))d+=bar(local('Masculino','Male','男性'),y.genders.male);
  if(num(y.genders?.female))d+=bar(local('Femenino','Female','女性'),y.genders.female);
  if(d)demographics='<div class="geo"><strong>'+local('Demografía','Audience demographics','視聴者属性')+'</strong>'+d+period(y.demographicPeriod.start,y.demographicPeriod.end)+'</div>';
 }
 return {metrics:rows?'<div class="metrics">'+rows+'</div>'+(r?period(r.start,r.end):''):unavailable(),geo:geography+demographics};
}
const titleMap={home:['Colaboraciones','Partnerships','コラボレーション'],portfolio:['Portafolio','Portfolio','ポートフォリオ'],'project/rebel-mix':['Rebel Mix','Rebel Mix','Rebel Mix'],'project/libro-vida':['El libro de la vida','El libro de la vida','El libro de la vida'],'project/el-limbo':['El limbo','Limbo','Limbo'],'project/adashima':['AdaShima and Chill','AdaShima and Chill','AdaShima and Chill'],'project/sueno-liminal':['Sueño Liminal','Liminal Dream','Sueño Liminal']};
export function partnershipsPage(home,locale='es',route=false,audience={}){
 const lang=langs.includes(locale)?locale:'es',i=langs.indexOf(lang),path=route===true?'/partnerships/portfolio/':typeof route==='string'?route:'/partnerships/';
 const key=path==='/partnerships/'?'home':path==='/partnerships/portfolio/'?'portfolio':'project/'+path.split('/').filter(Boolean).at(-1);
 let body=V05_VIEWS[key];if(!body)throw Error('Unknown Partnerships route');
 const y=youtube(audience);
 body=body.replace('<div id="YT_METRICS_SLOT"></div>',y.metrics).replace('<div id="YT_GEO_SLOT"></div>',y.geo).replace('<div id="TW_FOLLOWERS_SLOT"></div>',num(audience?.twitch?.followers)?'<div class="metrics">'+metric(fmt(audience.twitch.followers),local('Seguidores','Followers','フォロワー数'))+'</div>':unavailable());
 const labels=Object.fromEntries(langs.map((x,j)=>[x,{...KG_CHROME_LABELS_V1[x],musicNav:KG_CHROME_LABELS_V1[x].music,communityNav:KG_CHROME_LABELS_V1[x].community,music:KG_CHROME_LABELS_V1[x].music.replace(/ ▾$/,''),community:KG_CHROME_LABELS_V1[x].community.replace(/ ▾$/,''),back:['← Volver','← Back','← 戻る'][j]}]));
 const chrome=s=>s.replace(/href="#(travel|community)"/g,'href="/#$1"').replace(/(data-i18n="([^"]+)">)[^<]*(?=<)/g,(m,p,k)=>labels[lang][k]?p+esc(labels[lang][k]):m).replace(/(data-lang="(es|en|ja)" aria-pressed=")(true|false)"/g,(_,p,k)=>p+String(k===lang)+'"');
 const header=chrome(part(home,/<header>[\s\S]*?<\/header>/)),rail=part(home,/<aside class="social"[\s\S]*?<\/aside>/),bottom=part(home,/<div class="social-bottom"[\s\S]*?<\/div>/),drawer=chrome(part(home,/<div class="overlay"[\s\S]*?<\/nav><\/div>/)),menu=part(home,/<button class="menu-trigger"[\s\S]*?<\/button>/),footer=part(home,/<footer class="kg-clean-footer"[\s\S]*?<\/footer>/),style=part(home,/<style>[\s\S]*?<\/style>/);
 body=body.replace(/(<div class="eyebrow">[\s\S]*?<\/div>|<div class="breadcrumb">[\s\S]*?<\/div>)/,'$1'+menu);
 body=body.replace(/(<span data-en="([^"]*)" data-es="([^"]*)" data-ja="([^"]*)">)[^<]*(<\/span>)/g,(_,p,en,es,ja,end)=>p+({es,en,ja}[lang])+end);
 if(lang==='ja')body=body.replace('data-ja-only="" hidden=""','data-ja-only=""');
 body=body.replace(/mailto:drago68575@gmail\.com\?subject=[^"]+/,'mailto:drago68575@gmail.com?subject='+encodeURIComponent(subjects[i]));
 const data=JSON.stringify({labels,subjects,titles:titleMap[key]}).replace(/</g,'\\u003c');
 const js=String.raw`(()=>{const d=JSON.parse(document.getElementById('p-loc').textContent),langs=['es','en','ja'],key='kgblaze.locale.v1',u=new URL(location.href);
 const setLang=(l,persist=true)=>{const i=langs.indexOf(l);if(i<0)return;document.documentElement.lang=l;document.title=d.titles[i]+' | KGBlaze';document.querySelectorAll('[data-es][data-en][data-ja]').forEach(e=>e.textContent=e.dataset[l]);document.querySelectorAll('[data-i18n]').forEach(e=>{if(d.labels[l][e.dataset.i18n])e.textContent=d.labels[l][e.dataset.i18n]});document.querySelectorAll('[data-lang]').forEach(e=>e.setAttribute('aria-pressed',String(e.dataset.lang===l)));document.querySelectorAll('[data-ja-only]').forEach(e=>e.hidden=l!=='ja');const a=document.getElementById('contact-email');if(a)a.href='mailto:drago68575@gmail.com?subject='+encodeURIComponent(d.subjects[i]);const menu=document.getElementById('menu-open');if(menu)menu.setAttribute('aria-label',['Abrir menú lateral','Open side menu','サイドメニューを開く'][i]);document.querySelectorAll('[data-dir]').forEach(b=>b.setAttribute('aria-label',Number(b.dataset.dir)<0?['Anterior','Previous','前へ'][i]:['Siguiente','Next','次へ'][i]));const epic=document.getElementById('epic-copy');if(epic)epic.title=['Copiar código PADORU','Copy code PADORU','コード PADORU をコピー'][i];if(persist){try{localStorage.setItem(key,l)}catch{}document.cookie='kgblaze_lang='+l+'; Path=/; Max-Age=31536000; SameSite=Lax'}if(u.searchParams.has('lang')){u.searchParams.delete('lang');history.replaceState(null,'',u.href)}};
 let selected=u.searchParams.get('lang');if(!langs.includes(selected)){try{selected=localStorage.getItem(key)}catch{}}setLang(langs.includes(selected)?selected:document.documentElement.lang);document.querySelectorAll('[data-lang]').forEach(e=>e.addEventListener('click',()=>setLang(e.dataset.lang)));
 const overlay=document.getElementById('menu-overlay'),open=document.querySelector('.menu-trigger');const toggle=v=>{overlay?.classList.toggle('open',v);overlay?.setAttribute('aria-hidden',String(!v));open?.setAttribute('aria-expanded',String(v));};open?.addEventListener('click',()=>toggle(true));document.getElementById('menu-back')?.addEventListener('click',()=>toggle(false));overlay?.addEventListener('click',e=>{if(e.target===overlay)toggle(false)});document.addEventListener('keydown',e=>{if(e.key==='Escape')toggle(false)});
 const track=document.getElementById('featured-track'),dots=[...document.querySelectorAll('#featured-dots button')];if(track){const cards=[...track.children];const offset=i=>cards[i].offsetLeft-cards[0].offsetLeft;const current=()=>{let idx=0;cards.forEach((c,i)=>{if(Math.abs(offset(i)-track.scrollLeft)<Math.abs(offset(idx)-track.scrollLeft))idx=i});if(track.scrollLeft>0&&track.scrollLeft>=track.scrollWidth-track.clientWidth-2)idx=cards.length-1;return idx};const go=i=>track.scrollTo({left:offset(Math.max(0,Math.min(cards.length-1,i))),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});track.addEventListener('scroll',()=>dots.forEach((b,i)=>b.setAttribute('aria-current',String(i===current()))),{passive:true});dots.forEach(b=>b.addEventListener('click',()=>go(+b.dataset.i)));document.querySelectorAll('[data-dir]').forEach(b=>b.addEventListener('click',()=>go(current()+Number(b.dataset.dir))))}
 const filters=[...document.querySelectorAll('[data-filter]')],active=new Set();filters.forEach(b=>b.addEventListener('click',()=>{const k=b.dataset.filter;if(k==='all')active.clear();else if(active.has(k))active.delete(k);else active.add(k);filters.forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.filter==='all'?!active.size:active.has(x.dataset.filter))));document.querySelectorAll('.project-card[data-tags]').forEach(c=>c.hidden=active.size>0&&!c.dataset.tags.split('|').some(t=>active.has(t)))}));
 document.querySelector('.hero-art')?.addEventListener('contextmenu',e=>e.preventDefault());document.getElementById('epic-copy')?.addEventListener('click',async()=>{let ok=false;try{await navigator.clipboard.writeText('PADORU');ok=true}catch{}const l=langs.indexOf(document.documentElement.lang);document.getElementById('epic-status').textContent=(ok?['Código copiado: PADORU','Code copied: PADORU','コードをコピーしました：PADORU']:['No se pudo copiar. Código: PADORU','Could not copy. Code: PADORU','コピーできませんでした。コード：PADORU'])[l]});})();`;
 return '<!doctype html><html lang="'+lang+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>'+esc(titleMap[key][i])+' | KGBlaze</title><link rel="stylesheet" href="/music/assets/typography-v1.css">'+style+'<style>'+V05_CSS+'</style></head><body class="kg-partners">'+header+rail+'<div class="p-surface">'+body+'</div>'+footer+bottom+drawer+'<script type="application/json" id="p-loc">'+data+'</script><script>'+js+'</script></body></html>';
}
