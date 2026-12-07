import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const viewer=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
const start=viewer.indexOf('function flightYouTubeVideo(e){');
const end=viewer.indexOf('function statusColor(',start);
assert.ok(start>=0&&end>start,'Patched public helper exists');
const code=viewer.slice(start,end);
function cardVideo(event,observations={}){
 const sandbox={publicState:{sync:observations},verifiedItem:s=>!!s?.verified&&s?.matchConfirmed&&s?.checkedAt,URL};
 return runInNewContext(code+'\nflightYouTubeVideo',sandbox)(event);
}
const base={id:'tw:killer',platforms:['yt','tw'],status:'A TIEMPO'};

test('Killer Chat room manually linked in editor opens directly without any sync observations',()=>{
 const v=cardVideo({...base,videoId:'JDkg-5tZ3G0'});
 assert.equal(v.id,'JDkg-5tZ3G0');
 assert.equal(v.url,'https://youtu.be/JDkg-5tZ3G0');
});

test('No editable room, no verified matching sync => use general channel fallback',()=>{
 assert.equal(cardVideo(base),null);
 assert.equal(cardVideo({...base,videoId:'invalid'}),null);
 assert.equal(cardVideo({...base,videoId:'JDkg-5tZ3G0',platforms:['tw']}),null);
 assert.equal(cardVideo(base,{[base.id]:{youtube:{videoId:'abcdefghijk',matchConfirmed:true,verified:false,checkedAt:'2026-10-13T12:00:00Z'}}}),null);
});

test('Trust editorial room ID over a different verified sync record for navigation, not live status',()=>{
 const v=cardVideo({...base,videoId:'JDkg-5tZ3G0'},{[base.id]:{youtube:{videoId:'abcdefghijk',matchConfirmed:true,verified:true,checkedAt:'2026-10-13T12:00:00Z'}}});
 assert.equal(v.url,'https://youtu.be/JDkg-5tZ3G0');
 assert.equal(viewer.includes('const hasYT=p.includes(\'yt\'),hasTW=p.includes(\'tw\')'),true,'Status logic is preserved');
});

test('An independently verified room still works if manual ID was not provided',()=>{
 const v=cardVideo(base,{[base.id]:{youtube:{videoId:'abcdefghijk',matchConfirmed:true,verified:true,checkedAt:'2026-10-13T12:00:00Z',status:'upcoming'}}});
 assert.equal(v.url,'https://youtu.be/abcdefghijk');
});

test('Recognize verified watch/live/short URL and reject malicious hosts or malformed IDs',()=>{
 const entry=url=>cardVideo(base,{[base.id]:{youtube:{url,matchConfirmed:true,verified:true,checkedAt:'2026-10-13T12:00:00Z',status:'upcoming'}}});
 assert.equal(entry('https://youtube.com/live/abcdefghijk')?.url,'https://youtu.be/abcdefghijk');
 assert.equal(entry('https://www.youtube.com/watch?v=abcdefghijk')?.id,'abcdefghijk');
 assert.equal(entry('https://youtu.be/abcdefghijk')?.id,'abcdefghijk');
 assert.equal(entry('https://youtube.com.evil.test/watch?v=abcdefghijk'),null);
 assert.equal(entry('http://youtube.com/watch?v=abcdefghijk'),null);
});

test('Public card uses preferred maxres thumbnail and a single HQ fallback',()=>{
 assert.match(viewer,/const video=flightYouTubeVideo\(e\)/);
 assert.match(viewer,/flightThumbnail\(video\.id\)/);
 assert.match(viewer,/a\.href=p==='yt'&&video\?\.url\?video\.url:DEST\[p\]/);
 const start=viewer.indexOf('const flightThumbCache=new Map();');
 const end=viewer.indexOf('function showSelectedFlight(',start);
 assert.ok(start>=0&&end>start);
 const requests=[];let last;
 class MockImage {
  constructor(){last=this;this.complete=false;this.naturalWidth=0;this.naturalHeight=0;}
  set src(value){this._src=value;requests.push(value)}
  get src(){return this._src}
  decode(){return Promise.resolve()}
 }
 const get=runInNewContext(viewer.slice(start,end)+'\nflightThumbnail',{Image:MockImage,setTimeout:()=>0,clearTimeout:()=>{}});
 const id='abcdefghijk',entry=get(id);
 assert.equal(requests[0],'https://i.ytimg.com/vi/'+id+'/maxresdefault.jpg');
 last.naturalWidth=120;last.naturalHeight=90;last.onload();
 assert.equal(requests[1],'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg');
 last.naturalWidth=480;last.naturalHeight=360;last.onload();
 assert.equal(get(id),entry);
 return entry.promise.then(ok=>{assert.equal(ok,true);assert.equal(requests.length,2);assert.equal(entry.img.naturalWidth,480);});
});
test('Flight thumbnail failure stops after one HQ attempt',async()=>{
 const start=viewer.indexOf('const flightThumbCache=new Map();'),end=viewer.indexOf('function showSelectedFlight(',start);
 const requests=[];let last;
 class MockImage{constructor(){last=this;this.complete=false;}set src(v){requests.push(v)}}
 const get=runInNewContext(viewer.slice(start,end)+'\nflightThumbnail',{Image:MockImage,setTimeout:()=>0,clearTimeout:()=>{}});
 const entry=get('abcdefghijk');last.onerror();last.onerror();
 assert.equal(await entry.promise,false);assert.equal(requests.length,2);
});
