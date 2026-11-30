import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {timelinePage} from '../src/timeline-page.mjs';
import {partnershipsPage} from '../src/partnerships-page.mjs';
const home=await readFile(new URL('../public/home.html',import.meta.url),'utf8');

test('CP05 restores original shared music palette and AdaShima category',()=>{for(const [l,label] of [['es','Lectura dramatizada'],['en','Drama reading'],['ja','朗読劇']]){const h=timelinePage(home,l);for(const page of [h,partnershipsPage(home,l,'/partnerships/portfolio/rebel-mix/'),partnershipsPage(home,l,'/partnerships/portfolio/sueno-liminal/')]){assert.match(page,/\.journey-content \.music\{--c:#8E246F;--t:#FFEDF8;--a:#FA0073\}/);assert.match(page,/class="journey-event music major/);assert.doesNotMatch(page,/music--neutral/);}for(const page of [h,partnershipsPage(home,l,'/partnerships/portfolio/adashima/')]){const card=[...page.matchAll(/<article class="journey-event reading [^"]*"[^>]*>[\s\S]*?<\/article>/g)].map(m=>m[0]).find(x=>x.includes('AdaShima and Chill'));assert.ok(card);assert.ok(card.includes(label));assert.match(page,/\.journey-content \.reading\{--c:#A7335D;--t:#FFEDF4\}/);assert.doesNotMatch(card,/Voz y comunidad/);}}});
