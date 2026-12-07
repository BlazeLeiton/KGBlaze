// Browser-side audio engine. Serialized together with the campaign runtime.
// A single decoded buffer loops on the audio rendering thread, not a JS timer.
export function createCampaignAudio(config,target,now,onState){
 const Context=window.AudioContext||window.webkitAudioContext;
 let context=null,gain=null,buffer=null,pending=null,source=null,wanted=false,disposed=false,serial=0,needsSync=false;
 function notify(playing,busy=false){if(!disposed)onState(playing,busy)}
 function stopSource(){if(!source)return;const old=source;source=null;try{old.stop()}catch{}try{old.disconnect()}catch{}}
 function startSource(){
  if(disposed||!wanted||!buffer||context.state!=='running')return;
  stopSource();
  const period=config.audioLoopSeconds||buffer.duration,rate=buffer.duration/period;
  const node=context.createBufferSource();node.buffer=buffer;node.loop=true;node.loopStart=0;node.loopEnd=buffer.duration;node.playbackRate.value=rate;
  node.connect(gain);
  // Phase is referenced to the same UTC target as the display, at scheduled start.
  // Browser/hardware output latency can still affect perceived alignment.
  const lead=.025;
  const phase=config.audioLoopSeconds?(((now()-target)/1000+lead)%period+period)%period:0;
  node.start(context.currentTime+lead,phase*rate);source=node;needsSync=false;notify(true);
 }
 function ensureContext(){
  if(context)return;
  context=new Context();gain=context.createGain();gain.gain.value=.8;gain.connect(context.destination);
  context.onstatechange=()=>{
   if(disposed||!wanted)return;
   if(context.state!=='running'&&source){needsSync=true;notify(false,true)}
   else if(context.state==='running'&&needsSync&&buffer){try{startSource()}catch{wanted=false;stopSource();notify(false)}}
  };
 }
 function load(){
  if(buffer)return Promise.resolve(buffer);
  if(!pending)pending=fetch(config.audio,{credentials:'same-origin'}).then(r=>{if(!r.ok)throw Error('Audio unavailable');return r.arrayBuffer()}).then(b=>context.decodeAudioData(b)).then(b=>{if(!Number.isFinite(b.duration)||b.duration<=0)throw Error('Invalid audio buffer');if(!disposed)buffer=b;return b}).catch(e=>{pending=null;throw e});
  return pending;
 }
 async function toggle(){
  if(disposed||!Context)return;
  if(wanted){wanted=false;serial++;needsSync=false;stopSource();notify(false);return}
  wanted=true;const token=++serial;notify(false,true);
  try{
   ensureContext();
   // Resume is initiated synchronously within the user's click.
   await Promise.all([context.resume(),load()]);
   if(disposed||!wanted||token!==serial)return;
   if(context.state!=='running')throw Error('Audio context not running');
   startSource();
  }catch{if(!disposed&&token===serial){wanted=false;stopSource();notify(false)}}
 }
 function onVisible(){if(!disposed&&wanted&&context&&context.state!=='running')context.resume().catch(()=>{});}
 function dispose(){if(disposed)return;disposed=true;wanted=false;serial++;stopSource();if(context){context.onstatechange=null;context.close().catch(()=>{})}buffer=null;pending=null;}
 return {available:!!Context,toggle,onVisible,dispose};
}
