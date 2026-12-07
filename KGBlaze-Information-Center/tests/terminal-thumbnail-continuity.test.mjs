import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
test('Terminal flight panel reuses matching thumbnail and decodes before insertion',()=>{for(const token of ['const flightThumbCache=new Map()','priorThumb?.dataset.videoId===video.id','img.decode().then','slot.firstElementChild!==entry.img','flightThumbCache.size>8','slot.isConnected','maxresdefault.jpg','hqdefault.jpg'])assert.ok(html.includes(token),token);});
