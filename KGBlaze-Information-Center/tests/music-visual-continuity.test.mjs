import test from 'node:test';
import assert from 'node:assert/strict';
import {musicNavigationScript as nav} from '../src/music-navigation.mjs';
test('Rebel Mix V1.7: decoded version art, bounded song-only warmup, atomic navigation',()=>{assert.doesNotThrow(()=>new Function(nav));for(const token of ['DETAIL_ART_LIMIT=24','DETAIL_ART_TIMEOUT=3500','img.decode()','warmSongArt(d,locale)','await prepareDetailArt(n,was);if(request!==seq)return;state=candidate','retainDetailArt(prev,n);panel.replaceChildren(n)','fresh.hidden=true'])assert.ok(nav.includes(token),token);assert.ok(!nav.includes('warmSongArt(await data(\'\')'));});
