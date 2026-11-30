import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {timelinePage} from '../src/timeline-page.mjs';
import {partnershipsPage} from '../src/partnerships-page.mjs';
const home=await readFile(new URL('../public/home.html',import.meta.url),'utf8');
test('CP04 both music highlights share restored blue accent in Timeline and Portfolio',()=>{for(const l of ['es','en','ja']){const h=timelinePage(home,l);assert.equal((h.match(/class="journey-event music music--neutral /g)||[]).length,2);assert.match(h,/\.journey-content \.music--neutral\{--c:#020C41;--t:#E7EFFB;--a:#020C41\}/);assert.match(h,/class="journey-event reading /);for(const slug of ['rebel-mix','sueno-liminal'])assert.match(partnershipsPage(home,l,'/partnerships/portfolio/'+slug+'/'),/class="journey-event music music--neutral /);assert.doesNotMatch(partnershipsPage(home,l,'/partnerships/portfolio/adashima/'),/class="journey-event music music--neutral /);}});

test('CP05 AdaShima restores Stage 41 voice and community label without changing reading discipline palette',()=>{for(const [l,label] of [['es','Voz y comunidad'],['en','Voice and community'],['ja','声の表現・コミュニティ']]){for(const h of [timelinePage(home,l),partnershipsPage(home,l,'/partnerships/portfolio/adashima/')]){const cards=[...h.matchAll(/<article class="journey-event reading [^"]*">[\s\S]*?<\/article>/g)].map(m=>m[0]);const a=cards.find(c=>c.includes('AdaShima and Chill'));assert.ok(a);assert.ok(a.includes(label));assert.match(h,/\.journey-content \.reading\{--c:#A7335D;--t:#FFEDF4\}/);}}});
