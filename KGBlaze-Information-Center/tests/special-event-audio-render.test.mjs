import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createServer} from 'node:http';
import {spawn,spawnSync} from 'node:child_process';
test('Chromium renders the supplied decoded clock in continuous two-second cycles',{timeout:60000},async t=>{
 const chrome=[process.env.CHROME_BIN,'google-chrome','google-chrome-stable','chromium','chromium-browser'].filter(Boolean).find(x=>spawnSync(x,['--version'],{timeout:2500}).status===0);
 if(!chrome){t.skip('Chromium unavailable');return}
 const asset=readFileSync(new URL('../public/assets/special-events/doomsday-clock.mp3',import.meta.url));
 const html='<!doctype html><meta charset="utf-8"><script>(async()=>{let result;try{const rate=44100,period=2,ctx=new OfflineAudioContext(1,rate*8,rate);const mp3=Uint8Array.from(atob("'+asset.toString('base64')+'"),c=>c.charCodeAt(0));const buffer=await ctx.decodeAudioData(mp3.buffer);const source=ctx.createBufferSource();source.buffer=buffer;source.loop=true;source.loopStart=0;source.loopEnd=buffer.duration;source.playbackRate.value=buffer.duration/period;source.connect(ctx.destination);source.start(0);const output=(await ctx.startRendering()).getChannelData(0);const samples=rate*period;let energy=0,error=0;for(let i=0;i<samples;i++){energy+=output[i]*output[i];for(let j=1;j<4;j++){const delta=output[i]-output[i+j*samples];error+=delta*delta}}result={decodedSamples:buffer.length,period:buffer.duration/source.playbackRate.value,renderedSamples:output.length,relativeRepeatError:Math.sqrt(error/(3*energy)),rms:Math.sqrt(energy/samples)}}catch(e){result={error:String(e)}}await fetch("/result",{method:"POST",body:JSON.stringify(result)})})();</script>';
 let done;const result=new Promise(resolve=>{done=resolve});const server=createServer((req,res)=>{if(req.method==='POST'&&req.url==='/result'){let s='';req.on('data',b=>s+=b);req.on('end',()=>{res.end('ok');done(JSON.parse(s))});return}res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(html)});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const profile=mkdtempSync(join(tmpdir(),'kg-audio-'));
 let child,timer;
 try{child=spawn(chrome,['--headless','--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--no-first-run','--user-data-dir='+profile,'http://127.0.0.1:'+server.address().port+'/'],{stdio:'ignore',detached:process.platform!=='win32'});const data=await Promise.race([result,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Offline audio renderer timed out')),30000);child.on('error',reject)})]);console.log('Padoomsday PCM continuity:',JSON.stringify(data));assert.ok(!data.error,JSON.stringify(data));assert.equal(data.decodedSamples,88059);assert.equal(data.renderedSamples,352800);assert.ok(Math.abs(data.period-2)<1e-6,JSON.stringify(data));assert.ok(data.rms>0);assert.ok(data.relativeRepeatError<.15,JSON.stringify(data));}
 finally{clearTimeout(timer);if(child?.pid){const signal=(name)=>{try{if(process.platform==='win32')child.kill(name);else process.kill(-child.pid,name)}catch(e){if(e.code!=='ESRCH')throw e}};signal('SIGTERM');await new Promise(r=>{if(child.exitCode!==null||child.signalCode!==null)r();else child.once('exit',r)});if(process.platform!=='win32')signal('SIGKILL')}await new Promise(r=>server.close(r));rmSync(profile,{recursive:true,force:true,maxRetries:20,retryDelay:150})}
});
