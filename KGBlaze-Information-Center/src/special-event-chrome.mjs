import {PADOOMSDAY,THEMES,campaignSnapshot,countdownParts} from './special-events.mjs';
import {IMPERIAL_HERO_URI} from './special-event-imperial-art.mjs';
import {createCampaignAudio} from './special-event-audio.mjs';
const css=`
html[data-kg-special] [data-kg-special-header]{
 background:repeating-linear-gradient(120deg,transparent 0 21px,#dcccc909 21px 22px,transparent 22px 43px),linear-gradient(110deg,#08110d 0%,#2d4637 53%,#08110d 100%)!important;
 border-bottom:1px solid #696e28!important;box-shadow:inset 0 1px #8d807a66,inset 0 -3px #08110d80;
}
html[data-kg-special] [data-kg-special-grid]{
 display:grid!important;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr)!important;
 align-items:center!important;column-gap:10px!important;
}
html[data-kg-special] [data-kg-special-grid]>.brand,html[data-kg-special] [data-kg-special-grid]>.kg-site-logo{grid-column:1;grid-row:1;justify-self:start;white-space:nowrap}
html[data-kg-special] [data-kg-special-grid]>.right,html[data-kg-special] [data-kg-special-grid]>.langs,html[data-kg-special] [data-kg-special-grid]>.kg-site-langs{grid-column:3;grid-row:1;justify-self:end;margin-left:0!important}
html[data-kg-special] [data-kg-special-grid]>nav:not(.langs):not(.kg-site-langs),
html[data-kg-special] [data-kg-special-grid]>.right>.salidas{display:none!important}
html[data-kg-special] [data-kg-special-trigger]{display:flex!important}

/* Desktop keeps all original navigation. On intermediate widths the clock
   occupies a centered second header row rather than deleting links. */
@media(min-width:761px){
 html[data-kg-special] [data-kg-special-grid]{position:relative;grid-template-columns:auto minmax(0,1fr) auto!important;column-gap:15px!important}
 html[data-kg-special] [data-kg-special-grid]>nav:not(.langs):not(.kg-site-langs){display:flex!important;grid-column:2;grid-row:1;align-items:center;min-width:0;position:static}
 html[data-kg-special] [data-kg-special-grid]>.right>.salidas{display:inline-flex!important}
 html[data-kg-special] [data-kg-special-grid] .salidas,html[data-kg-special] [data-kg-special-grid] .site-departures,html[data-kg-special] [data-kg-special-grid] .kg-go-departures{background:#2D4637!important;border:1px solid #8D807A!important}
 html[data-kg-special] [data-kg-special-grid]>.kg-special-clock-clock{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);grid-column:auto;grid-row:auto}
}
@media(min-width:1200px){
 html[data-kg-special] [data-kg-special-grid]>nav:not(.langs):not(.kg-site-langs){width:max-content;max-width:calc(50vw - 200px);justify-self:start}
 html[data-kg-special] [data-kg-special-grid] .site-departures,html[data-kg-special] [data-kg-special-grid] .kg-go-departures{position:absolute!important;right:115px;top:50%;transform:translateY(-50%);margin:0!important}
}
@media(min-width:761px) and (max-width:1199px){
 html[data-kg-special] [data-kg-special-header]:not(.header),html[data-kg-special] [data-kg-special-header].header [data-kg-special-grid]{height:88px!important;min-height:88px!important;grid-template-rows:52px 30px!important;row-gap:0!important;padding-bottom:4px!important}
 html[data-kg-special] [data-kg-special-header].header{height:auto!important;min-height:88px!important}
 html[data-kg-special] [data-kg-special-grid]>.kg-special-clock-clock{position:static;transform:none;grid-column:1/-1;grid-row:2;justify-self:center}
 html[data-kg-special] [data-kg-special-grid]>.kg-special-clock-clock .kg-special-clock-unit strong{font-size:18px}
 html[data-kg-special] [data-kg-special-grid]>.kg-special-clock-clock .kg-special-clock-sep{font-size:16px}
 html[data-kg-special] [data-kg-special-grid]>.kg-special-clock-clock .kg-special-clock-unit small{font-size:7px}
 html[data-kg-special] body.kg-about .social,html[data-kg-special] body.kg-timeline .social,html[data-kg-special] .site-social-sidebar,html[data-kg-special] .kg-site-social-desktop{top:88px!important}
 html[data-kg-special] #menu-overlay.open,html[data-kg-special] .site-drawer:not([hidden]),html[data-kg-special] .kg-site-drawer:not([hidden]){top:88px!important}
}

/* Approved combination A: Latverian Imperial. Scoped to the temporary header
 and its existing navigation trigger; restore the original colors at zero. */
html[data-kg-special] [data-kg-special-grid] .langs button,
html[data-kg-special] [data-kg-special-grid] .langs a,
html[data-kg-special] [data-kg-special-grid] .kg-site-langs button{color:var(--kg-special-secondary)!important}
html[data-kg-special] [data-kg-special-grid] .langs button[aria-pressed="true"],
html[data-kg-special] [data-kg-special-grid] .langs a[aria-current],
html[data-kg-special] [data-kg-special-grid] .kg-site-langs button.active,
html[data-kg-special] [data-kg-special-grid] .kg-site-langs button[aria-pressed="true"]{color:var(--kg-special-primary)!important;border-bottom-color:var(--kg-special-accent)!important}
html[data-kg-special] [data-kg-special-trigger] svg path{stroke:var(--kg-special-accent)!important}
.kg-special-clock-clock{display:none}
html[data-kg-special] .kg-special-clock-clock{
 grid-column:2;grid-row:1;justify-self:center;display:flex;align-items:flex-start;justify-content:center;gap:0;
 color:var(--kg-special-primary);font-variant-numeric:tabular-nums;white-space:nowrap;line-height:1.03;
}
.kg-special-clock-unit{display:flex;min-width:0;flex-direction:column;align-items:center;gap:2px}
.kg-special-clock-unit strong{font-size:clamp(16px,2.25vw,25px);font-weight:500;letter-spacing:.045em;line-height:1.05;color:var(--kg-special-primary)}
.kg-special-clock-unit small{font-size:8px;font-weight:600;color:var(--kg-special-secondary);letter-spacing:.025em;text-transform:uppercase}
.kg-special-clock-sep{font-size:clamp(13px,1.9vw,22px);font-weight:400;padding:0 4px;line-height:1.05;color:var(--kg-special-primary)}
@media(max-width:760px){
 html[data-kg-special] [data-kg-special-grid]{grid-template-columns:auto minmax(0,1fr) auto!important;column-gap:5px!important}
 .kg-special-clock-unit{gap:1px}
 .kg-special-clock-unit strong{font-size:clamp(11px,3.65vw,19px);letter-spacing:0}
 .kg-special-clock-unit small{font-size:6px;letter-spacing:0}
 .kg-special-clock-sep{font-size:clamp(10px,3.15vw,16px);padding:0 1px}
}
@media(max-width:350px){.kg-special-clock-unit strong{font-size:11px}.kg-special-clock-unit small{font-size:5px}.kg-special-clock-sep{font-size:10px;padding:0 1px}}

/* The regular shared drawer is mobile-only. It becomes the desktop
 navigation while the campaign clock occupies the horizontal nav slot. */
@media(min-width:761px){
 html[data-kg-special] #menu-overlay.open{display:block!important;position:fixed;inset:58px 0 0;z-index:90;background:#08110db8}
 html[data-kg-special] #menu-overlay .drawer{position:absolute;right:0;top:0;bottom:0;width:min(85vw,355px);padding:22px;background:#020C41;color:white;overflow:auto;box-shadow:-8px 0 22px #0005}
 html[data-kg-special] #menu-overlay .drawer a{display:block;border-bottom:1px solid #a5ebff4b;padding:17px 8px}
 html[data-kg-special] #menu-overlay .back{background:transparent;color:#fff;border:1px solid #A5EBFF;border-radius:7px;padding:9px 15px;cursor:pointer}
 html[data-kg-special] body.scroll-lock{overflow:hidden}
}
/* All home-specific rules remain outside the first, shared home style. */
html[data-kg-special][data-kg-special-home] body>header,
html[data-kg-special][data-kg-special-home] .social,
html[data-kg-special][data-kg-special-home] .social-bottom,
html[data-kg-special][data-kg-special-home] .kg-clean-footer,
html[data-kg-special][data-kg-special-home] .drawer{
 background:linear-gradient(110deg,var(--kg-special-deep),var(--kg-special-base) 53%,var(--kg-special-deep))!important;
 border-color:var(--kg-special-patina)!important;
}
html[data-kg-special][data-kg-special-home] body>header .langs button{color:var(--kg-special-secondary)!important}
html[data-kg-special][data-kg-special-home] body>header .langs button[aria-pressed="true"]{color:var(--kg-special-primary)!important;border-bottom-color:var(--kg-special-accent)!important}
html[data-kg-special][data-kg-special-home] body>header .salidas{background:#2D4637!important;border:1px solid var(--kg-special-metal)}
html[data-kg-special][data-kg-special-home] .hero{
 background-color:#08110D!important;
 background-image:linear-gradient(90deg,#08110d22 0%,#08110d18 23%,#08110d70 48%,#08110d65 100%),url("${IMPERIAL_HERO_URI}")!important;
 background-position:center,center!important;background-size:cover,cover!important;background-repeat:no-repeat!important;
 box-shadow:inset 0 1px #8d807a80,inset 0 -2px #696e28;
}
html[data-kg-special][data-kg-special-home] .hero:after{background:linear-gradient(0deg,#08110d88,#08110d00)!important;pointer-events:none}
html[data-kg-special][data-kg-special-home] .hero .media{background:linear-gradient(160deg,#25392cf0,#091710f5 52%,#0e1c14f5)!important;border:1px solid #8D807A!important;box-shadow:inset 0 0 0 2px #08110d80,0 8px 24px #0006!important}
html[data-kg-special][data-kg-special-home] .hero .media h3{color:#F2F2F0!important}
html[data-kg-special][data-kg-special-home] .hero .media .state{color:#DCFAE6!important}
html[data-kg-special][data-kg-special-home] .kg-recognition-strip{background:linear-gradient(90deg,#0c1b12e6,#2d4637d9,#0c1b12e6)!important;border-color:#8D807A!important}
html[data-kg-special][data-kg-special-home] .kg-recognition-glyph{color:#FFDC8C!important}
html[data-kg-special][data-kg-special-home] .kg-recognition-copy small{color:#DCFAE6!important}
html[data-kg-special][data-kg-special-home] .social{background:linear-gradient(90deg,#08110d,#1e3024 48%,#2d4637 50%,#0c1b12 55%,#08110d)!important;box-shadow:inset -1px 0 #8d807a, inset -3px 0 #08110d!important}
html[data-kg-special][data-kg-special-home] .social-bottom{box-shadow:inset 0 1px #8d807a,inset 0 3px #08110d!important}
html[data-kg-special][data-kg-special-home] [data-kg-special-original]{display:none!important}
html[data-kg-special][data-kg-special-home] .kg-special-home-panel{position:relative;isolation:isolate;min-width:0;flex:1 1 auto;width:100%;padding:26px 7px 30px;text-align:center;border-top:1px solid #8d807a;border-bottom:1px solid #8d807a;background:radial-gradient(ellipse at 50% 43%,#08110df2 0%,#08110dcc 48%,#08110d35 100%);box-shadow:0 2px 0 #08110d,0 -2px 0 #08110d,0 7px 28px #0005;}
html[data-kg-special][data-kg-special-home] .kg-special-home-panel:before{content:"";position:absolute;inset:5px;pointer-events:none;border:1px solid #ffdc8c85;clip-path:polygon(0 0,8% 0,8% 1%,1% 1%,1% 15%,0 15%,0 0,100% 0,100% 15%,99% 15%,99% 1%,92% 1%,92% 0,100% 0,100% 100%,92% 100%,92% 99%,99% 99%,99% 85%,100% 85%,100% 100%,0 100%,0 85%,1% 85%,1% 99%,8% 99%,8% 100%,0 100%)}
html[data-kg-special][data-kg-special-home] .kg-special-home-panel:after{content:"";position:absolute;z-index:-1;inset:0;background:radial-gradient(ellipse at center,#5ad28c14,transparent 67%);pointer-events:none}
html[data-kg-special][data-kg-special-home] .kg-special-home-title{font-size:clamp(18px,2.45vw,38px)!important;line-height:1.16;margin:0 0 18px!important;font-weight:600;letter-spacing:.045em;text-transform:uppercase;overflow-wrap:anywhere;color:var(--kg-special-primary)}
html[data-kg-special][data-kg-special-home] .kg-special-clock-clock{justify-content:center;grid-column:auto;grid-row:auto;gap:0}
html[data-kg-special][data-kg-special-home] .kg-special-clock-unit strong{font-size:clamp(20px,2.7vw,42px);letter-spacing:.025em}
html[data-kg-special][data-kg-special-home] .kg-special-clock-unit small{font-size:clamp(7px,.72vw,10px)}
html[data-kg-special][data-kg-special-home] .kg-special-clock-sep{font-size:clamp(18px,2.2vw,32px);padding:0 3px}
html[data-kg-special][data-kg-special-home] .kg-special-audio{display:inline-flex;align-items:center;justify-content:center;flex:0 0 28px;width:28px;height:30px;color:var(--kg-special-secondary);background:transparent;border:0;padding:3px;cursor:pointer}
html[data-kg-special][data-kg-special-home] .kg-special-audio:disabled{opacity:.55;cursor:default}
html[data-kg-special][data-kg-special-home] .kg-special-audio:focus-visible{outline:2px solid var(--kg-special-accent)}
html[data-kg-special][data-kg-special-home] .kg-special-audio svg{width:21px;height:21px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
html[data-kg-special][data-kg-special-home] .kg-special-audio[aria-pressed="true"] .muted-mark,html[data-kg-special][data-kg-special-home] .kg-special-audio[aria-pressed="false"] .sound-mark{display:none}
@media(max-width:760px){
 html[data-kg-special][data-kg-special-home] body>header .right{gap:5px!important}
 html[data-kg-special][data-kg-special-home] .hero{background-position:center,13% top!important;background-size:cover,auto 660px!important;background-color:#08110d!important}
 html[data-kg-special][data-kg-special-home] .kg-special-home-panel{padding:18px 3px 20px}
 html[data-kg-special][data-kg-special-home] .kg-special-home-title{font-size:clamp(17px,4.5vw,27px)!important;letter-spacing:.025em;margin-bottom:13px!important}
 html[data-kg-special][data-kg-special-home] .kg-special-clock-unit strong{font-size:clamp(14px,4.4vw,25px);letter-spacing:0}
 html[data-kg-special][data-kg-special-home] .kg-special-clock-sep{font-size:clamp(12px,3.5vw,21px);padding:0 1px}
 html[data-kg-special][data-kg-special-home] .kg-special-clock-unit small{font-size:6px}
}

`;

function mountSpecial(snapshot,surface,parts,makeAudio){
 const c=snapshot?.campaign;if(!c)return;
 const doc=document,root=doc.documentElement,home=surface==='home';
 const target=Date.parse(c.targetAt),end=Date.parse(c.endsAt),server=Date.parse(snapshot.generatedAt);
 const offset=Number.isFinite(server)&&Math.abs(server-Date.now())>30000?server-Date.now():0;
 const now=()=>Date.now()+offset;
 if(!Number.isFinite(target)||now()>=end||now()>=target)return;
 const header=doc.querySelector(home?'body>header':'header.kg-site-header,header.header,body.kg-about>header,body.kg-timeline>header');
 if(!header||root.hasAttribute('data-kg-special'))return;
 const grid=header.querySelector(':scope > .shell')||header;
 const langs=grid.querySelector(':scope > .right, :scope > .langs, :scope > .kg-site-langs');
 const brand=grid.querySelector(':scope > .brand, :scope > .kg-site-logo');
 const trigger=doc.querySelector('main .menu-trigger,.journey-hero .menu-trigger,.site-menu-trigger,.kg-exterior-hero .kg-menu-lines');
 if(!langs||!brand||!trigger||trigger.closest('[hidden]'))return;
 const intro=home?doc.querySelector('.hero .intro'):null,original=intro?.querySelector(':scope > div:first-child');
 if(home&&(!intro||!original||!langs.querySelector('.langs')))return;
 const clock=doc.createElement('div');clock.className='kg-special-clock-clock';clock.setAttribute('role','timer');clock.setAttribute('aria-live','off');
 const units=[],labels=[];
 for(let i=0;i<5;i++){
  if(i){const sep=doc.createElement('span');sep.className='kg-special-clock-sep';sep.textContent=':';sep.setAttribute('aria-hidden','true');clock.append(sep)}
  const unit=doc.createElement('span');unit.className='kg-special-clock-unit';
  const n=doc.createElement('strong'),label=doc.createElement('small');units.push(n);labels.push(label);unit.append(n,label);clock.append(unit);
 }
 let panel=null,title=null,audioButton=null,audio=null;
 if(home){
  panel=doc.createElement('section');panel.className='kg-special-home-panel';
  title=doc.createElement('h1');title.className='kg-special-home-title';panel.append(title,clock);
  original.setAttribute('data-kg-special-original','');intro.insertBefore(panel,trigger);
  audioButton=doc.createElement('button');audioButton.type='button';audioButton.className='kg-special-audio';audioButton.setAttribute('aria-pressed','false');
  audioButton.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6h4l5 4V5L7 9H3"/><path class="muted-mark" d="m16 9 6 6m0-6-6 6"/><path class="sound-mark" d="M15 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12"/></svg>';
  langs.insertBefore(audioButton,langs.querySelector('.langs'));
  if(c.audio){
   audio=makeAudio(c,target,now,(playing,busy)=>{audioButton.setAttribute('aria-pressed',String(playing));audioButton.setAttribute('aria-busy',String(busy));localize()});
   audioButton.disabled=!audio.available;
   if(audio.available)audioButton.addEventListener('click',()=>audio.toggle());
  }else audioButton.disabled=true;
  root.setAttribute('data-kg-special-home','');
 }else{
  grid.insertBefore(clock,langs);grid.setAttribute('data-kg-special-grid','');
 }
 header.setAttribute('data-kg-special-header','');trigger.setAttribute('data-kg-special-trigger','');
 const copy={es:['MES','DÍA','HRS','MIN','SEG','Cuenta regresiva','Activar audio','Silenciar audio','Audio no disponible'],en:['MON','DAY','HRS','MIN','SEC','Countdown','Enable audio','Mute audio','Audio unavailable'],ja:['月','日','時','分','秒','カウントダウン','音声をオン','音声をミュート','音声は利用できません']};
 function localize(){const lang=copy[root.lang]?root.lang:'es',t=copy[lang];labels.forEach((el,i)=>{el.textContent=t[i]});clock.setAttribute('aria-label',t[5]);if(title)title.textContent=c.message[lang];if(audioButton){const a=t[audioButton.disabled?8:audioButton.getAttribute('aria-pressed')==='true'?7:6];audioButton.setAttribute('aria-label',a);audioButton.title=a}}
 const observer=new MutationObserver(localize);observer.observe(root,{attributes:true,attributeFilter:['lang']});
 let interval=null,finished=false;
 function restore(){if(finished)return;finished=true;if(trigger.getAttribute('aria-expanded')==='true'){const close=doc.querySelector('#menu-back,.site-drawer-close,.kg-site-drawer-close');close?.click();}root.removeAttribute('data-kg-special');root.removeAttribute('data-kg-special-home');header.removeAttribute('data-kg-special-header');grid.removeAttribute('data-kg-special-grid');trigger.removeAttribute('data-kg-special-trigger');if(original)original.removeAttribute('data-kg-special-original');if(panel)panel.remove();else clock.remove();if(audio)audio.dispose();if(audioButton)audioButton.remove();observer.disconnect();if(interval!==null)clearInterval(interval);doc.removeEventListener('visibilitychange',refresh);window.removeEventListener('pageshow',refresh);doc.removeEventListener('kgblaze:localechange',localize)}
 function tick(){const t=now();if(t>=end||t>=target){restore();return}parts(target,t).forEach((v,i)=>{units[i].textContent=String(v).padStart(2,'0')})}
 function refresh(){tick();if(!finished&&!doc.hidden)audio?.onVisible()}
 localize();tick();if(finished)return;root.setAttribute('data-kg-special',c.theme);
 interval=setInterval(tick,250);doc.addEventListener('visibilitychange',refresh);window.addEventListener('pageshow',refresh);doc.addEventListener('kgblaze:localechange',localize);
}
export function campaignChrome(surface,now=Date.now(),config=PADOOMSDAY){
 const snapshot=campaignSnapshot(config,{surface,now});
 if(!snapshot.campaign)return null;
 const theme=THEMES[snapshot.campaign.theme];
 const vars=Object.entries(theme).map(([key,value])=>'--kg-special-'+key+':'+value).join(';');
 const safe=JSON.stringify(snapshot).replace(/</g,'\\u003c');
 return {head:'<style id="kg-special-style">html[data-kg-special]{'+vars+'}'+css+'</style>',script:'<script id="kg-special-runtime">(()=>{const __name=(fn,name)=>Object.defineProperty(fn,"name",{value:name,configurable:true});('+mountSpecial.toString()+')('+safe+','+JSON.stringify(surface)+',' +countdownParts.toString()+','+createCampaignAudio.toString()+');})();</script>'};
}
export function withSpecialEvent(html,surface,now=Date.now(),config=PADOOMSDAY){
 const parts=campaignChrome(surface,now,config);
 if(!parts||typeof html!=='string'||!html.includes('</head>')||!html.includes('</body>')||html.includes('kg-special-runtime'))return html;
 return html.replace('</head>',parts.head+'</head>').replace('</body>',parts.script+'</body>');
}
