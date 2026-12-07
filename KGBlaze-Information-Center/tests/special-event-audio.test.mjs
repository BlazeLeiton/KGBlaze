import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {createCampaignAudio} from '../src/special-event-audio.mjs';
import {PADOOMSDAY} from '../src/special-events.mjs';
function fixture({deferred=false,fail=false}={}){
 let resolveFetch;const state={fetches:0,decodes:0,sources:[],states:[],closed:false};
 class Context{constructor(){this.currentTime=10;this.state='suspended';state.context=this}resume(){this.state='running';return Promise.resolve()}createGain(){return {gain:{value:0},connect(){}}}decodeAudioData(){state.decodes++;return Promise.resolve({duration:88059/44100})}createBufferSource(){const n={playbackRate:{value:1},connect(){},disconnect(){},start(t,o){this.startTime=t;this.offset=o},stop(){this.stopped=true}};state.sources.push(n);return n}close(){state.closed=true;return Promise.resolve()}}
 const response={ok:!fail,arrayBuffer:async()=>new ArrayBuffer(8)};
 const fetch=()=>{state.fetches++;return deferred?new Promise(r=>{resolveFetch=()=>r(response)}):Promise.resolve(response)};
 const fn=new vm.Script('('+createCampaignAudio.toString()+')').runInNewContext({window:{AudioContext:Context},fetch});
 const target=Date.parse(PADOOMSDAY.targetAt);const controller=fn(PADOOMSDAY,target,()=>target-10500,(playing,busy)=>state.states.push([playing,busy]));
 return {controller,state,finishFetch:()=>resolveFetch()};
}
test('gapless buffer: one download and decode, exact two-second period, UTC phase, mute and reuse',async()=>{
 const {controller:a,state:s}=fixture();assert.equal(s.fetches,0);await a.toggle();const n=s.sources[0];assert.equal(s.fetches,1);assert.equal(s.decodes,1);assert.equal(n.loop,true);assert.equal(n.loopEnd/n.playbackRate.value,2);assert.ok(Math.abs(n.offset/n.playbackRate.value-1.525)<1e-8);assert.equal(n.startTime,10.025);assert.deepEqual(s.states.at(-1),[true,false]);await a.toggle();assert.equal(n.stopped,true);await a.toggle();assert.equal(s.fetches,1);assert.equal(s.decodes,1);assert.equal(s.sources.length,2);a.dispose();assert.equal(s.closed,true);assert.ok(s.sources.every(n=>n.stopped));
});
test('mute or expire during asynchronous download prevents late playback',async()=>{
 for(const expire of [false,true]){const {controller:a,state:s,finishFetch}=fixture({deferred:true});const start=a.toggle();if(expire)a.dispose();else await a.toggle();finishFetch();await start;assert.equal(s.sources.length,0);if(!expire)a.dispose();}
});
test('fetch failure leaves sound muted and retryable',async()=>{const {controller:a,state:s}=fixture({fail:true});await a.toggle();assert.deepEqual(s.states.at(-1),[false,false]);assert.equal(s.sources.length,0);await a.toggle();assert.equal(s.fetches,2);a.dispose()});
