import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {timelinePage} from '../src/timeline-page.mjs';
import {partnershipsPage} from '../src/partnerships-page.mjs';
const home=await readFile(new URL('../public/home.html',import.meta.url),'utf8');
test('CP04 both music highlights share restored blue accent in Timeline and Portfolio',()=>{for(const l of ['es','en','ja']){const h=timelinePage(home,l);assert.equal((h.match(/class="journey-event music music--neutral /g)||[]).length,2);assert.match(h,/\.journey-content \.music--neutral\{--c:#020C41;--t:#E7EFFB;--a:#020C41\}/);assert.match(h,/class="journey-event reading /);for(const slug of ['rebel-mix','sueno-liminal'])assert.match(partnershipsPage(home,l,'/partnerships/portfolio/'+slug+'/'),/class="journey-event music music--neutral /);assert.doesNotMatch(partnershipsPage(home,l,'/partnerships/portfolio/adashima/'),/class="journey-event music music--neutral /);}});
