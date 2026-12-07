// Temporary, isolated public-header campaign. No dependencies on Home or About copy.
export const PADOOMSDAY_TARGET_UTC='2026-12-18T05:00:00Z';
export const PADOOMSDAY_HEADER_CONFIG=Object.freeze({
  enabled:true,target:PADOOMSDAY_TARGET_UTC,
  // Mexican alternative (NOT active): 2026-12-16T05:00:00Z.
  // After zero, restore the standard navigation automatically.
  restoreAtZero:true
});
export function padoomsdayParts(target,now){
  const total=Math.max(0,Math.ceil((target-now)/1000));
  // The present campaign is shorter than a calendar month. Keep the
  // first field zero and days exact; no approximation by 30-day months.
  return [0,Math.floor(total/86400),Math.floor(total/3600)%24,Math.floor(total/60)%60,total%60];
}
const css=`
html[data-kg-padoom] [data-kg-padoom-header]{
 background:repeating-linear-gradient(120deg,transparent 0 21px,#dcccc909 21px 22px,transparent 22px 43px),linear-gradient(110deg,#08110d 0%,#2d4637 53%,#08110d 100%)!important;
 border-bottom:1px solid #696e28!important;box-shadow:inset 0 1px #8d807a66,inset 0 -3px #08110d80;
}
html[data-kg-padoom] [data-kg-padoom-grid]{
 display:grid!important;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr)!important;
 align-items:center!important;column-gap:10px!important;
}
html[data-kg-padoom] [data-kg-padoom-grid]>.brand,html[data-kg-padoom] [data-kg-padoom-grid]>.kg-site-logo{grid-column:1;grid-row:1;justify-self:start;white-space:nowrap}
html[data-kg-padoom] [data-kg-padoom-grid]>.right,html[data-kg-padoom] [data-kg-padoom-grid]>.langs,html[data-kg-padoom] [data-kg-padoom-grid]>.kg-site-langs{grid-column:3;grid-row:1;justify-self:end;margin-left:0!important}
html[data-kg-padoom] [data-kg-padoom-grid]>nav:not(.langs):not(.kg-site-langs),
html[data-kg-padoom] [data-kg-padoom-grid]>.right>.salidas{display:none!important}
html[data-kg-padoom] [data-kg-padoom-trigger]{display:flex!important}
/* Approved combination A: Latverian Imperial. Scoped to the temporary header
 and its existing navigation trigger; restore the original colors at zero. */
html[data-kg-padoom] [data-kg-padoom-grid] .langs button,
html[data-kg-padoom] [data-kg-padoom-grid] .langs a,
html[data-kg-padoom] [data-kg-padoom-grid] .kg-site-langs button{color:#DCFAE6!important}
html[data-kg-padoom] [data-kg-padoom-grid] .langs button[aria-pressed="true"],
html[data-kg-padoom] [data-kg-padoom-grid] .langs a[aria-current],
html[data-kg-padoom] [data-kg-padoom-grid] .kg-site-langs button.active,
html[data-kg-padoom] [data-kg-padoom-grid] .kg-site-langs button[aria-pressed="true"]{color:#F2F2F0!important;border-bottom-color:#FFDC8C!important}
html[data-kg-padoom] [data-kg-padoom-trigger] svg path{stroke:#FFDC8C!important}
.kg-padoom-header-clock{display:none}
html[data-kg-padoom] .kg-padoom-header-clock{
 grid-column:2;grid-row:1;justify-self:center;display:flex;align-items:flex-start;justify-content:center;gap:0;
 color:#f2f2f0;font-variant-numeric:tabular-nums;white-space:nowrap;line-height:1.03;
}
.kg-padoom-header-unit{display:flex;min-width:0;flex-direction:column;align-items:center;gap:2px}
.kg-padoom-header-unit strong{font-size:clamp(16px,2.25vw,25px);font-weight:500;letter-spacing:.045em;line-height:1.05;color:#f2f2f0}
.kg-padoom-header-unit small{font-size:8px;font-weight:600;color:#dcfae6;letter-spacing:.025em;text-transform:uppercase}
.kg-padoom-header-sep{font-size:clamp(13px,1.9vw,22px);font-weight:400;padding:0 4px;line-height:1.05;color:#f2f2f0}
@media(max-width:760px){
 html[data-kg-padoom] [data-kg-padoom-grid]{grid-template-columns:auto minmax(0,1fr) auto!important;column-gap:5px!important}
 .kg-padoom-header-unit{gap:1px}
 .kg-padoom-header-unit strong{font-size:clamp(11px,3.65vw,19px);letter-spacing:0}
 .kg-padoom-header-unit small{font-size:6px;letter-spacing:0}
 .kg-padoom-header-sep{font-size:clamp(10px,3.15vw,16px);padding:0 1px}
}
@media(max-width:350px){.kg-padoom-header-unit strong{font-size:11px}.kg-padoom-header-unit small{font-size:5px}.kg-padoom-header-sep{font-size:10px;padding:0 1px}}
`;
function startHeader(config,parts){
  if(!config.enabled)return;
  const target=Date.parse(config.target);
  if(!Number.isFinite(target)||(config.restoreAtZero&&Date.now()>=target))return;
  const doc=document,root=doc.documentElement;
  const header=doc.querySelector('header.kg-site-header,header.header,body.kg-about>header,body.kg-timeline>header');
  if(!header)return;
  const grid=header.querySelector(':scope > .shell')||header;
  const langs=grid.querySelector(':scope > .right, :scope > .langs, :scope > .kg-site-langs');
  const brand=grid.querySelector(':scope > .brand, :scope > .kg-site-logo');
  const trigger=doc.querySelector('main .menu-trigger,.journey-hero .menu-trigger,.site-menu-trigger,.kg-exterior-hero .kg-menu-lines');
  // Never hide the old navigation if its replacement cannot be located.
  if(!langs||!brand||!trigger||trigger.closest('[hidden]'))return;
  if(grid.querySelector('.kg-padoom-header-clock'))return;
  const clock=doc.createElement('div');clock.className='kg-padoom-header-clock';
  clock.setAttribute('role','timer');clock.setAttribute('aria-live','off');
  const units=[],labels=[];
  for(let i=0;i<5;i++){
    if(i){const sep=doc.createElement('span');sep.className='kg-padoom-header-sep';sep.textContent=':';sep.setAttribute('aria-hidden','true');clock.append(sep)}
    const unit=doc.createElement('span');unit.className='kg-padoom-header-unit';
    const n=doc.createElement('strong'),label=doc.createElement('small');units.push(n);labels.push(label);unit.append(n,label);clock.append(unit);
  }
  grid.insertBefore(clock,langs);
  header.setAttribute('data-kg-padoom-header','');grid.setAttribute('data-kg-padoom-grid','');trigger.setAttribute('data-kg-padoom-trigger','');
  const copy={es:['MES','DÍA','HRS','MIN','SEG','Cuenta regresiva'],en:['MON','DAY','HRS','MIN','SEC','Countdown'],ja:['月','日','時','分','秒','カウントダウン']};
  const localize=()=>{const t=copy[root.lang]||copy.es;labels.forEach((el,i)=>{el.textContent=t[i]});clock.setAttribute('aria-label',t[5])};
  const observer=new MutationObserver(localize);
  observer.observe(root,{attributes:true,attributeFilter:['lang']});
  let interval=null,finished=false;
  const restore=()=>{if(finished)return;finished=true;root.removeAttribute('data-kg-padoom');header.removeAttribute('data-kg-padoom-header');grid.removeAttribute('data-kg-padoom-grid');trigger.removeAttribute('data-kg-padoom-trigger');clock.remove();observer.disconnect();if(interval!==null)clearInterval(interval);doc.removeEventListener('visibilitychange',tick);window.removeEventListener('pageshow',tick);doc.removeEventListener('kgblaze:localechange',localize)};
  function tick(){const now=Date.now();if(config.restoreAtZero&&now>=target){restore();return}parts(target,now).forEach((v,i)=>{units[i].textContent=String(v).padStart(2,'0')})}
  localize();tick();if(finished)return;
  root.setAttribute('data-kg-padoom','');
  interval=setInterval(tick,250);
  doc.addEventListener('visibilitychange',tick);window.addEventListener('pageshow',tick);doc.addEventListener('kgblaze:localechange',localize);
}
export const PADOOMSDAY_HEADER_HEAD='<style id="kg-padoom-header-style">'+css+'</style>';
export const PADOOMSDAY_HEADER_SCRIPT='<script id="kg-padoom-header-runtime">('+startHeader.toString()+')('+JSON.stringify(PADOOMSDAY_HEADER_CONFIG)+','+padoomsdayParts.toString()+');</script>';
export function withPadoomsdayHeader(html){
 if(typeof html!=='string'||!html.includes('</head>')||!html.includes('</body>')||html.includes('kg-padoom-header-runtime'))return html;
 return html.replace('</head>',PADOOMSDAY_HEADER_HEAD+'</head>').replace('</body>',PADOOMSDAY_HEADER_SCRIPT+'</body>');
}
