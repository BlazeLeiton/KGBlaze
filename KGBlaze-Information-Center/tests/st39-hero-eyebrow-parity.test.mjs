import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const read=path=>readFileSync(fileURLToPath(new URL(path,import.meta.url)),'utf8');
const home=read('../public/home.html');
const music=read('../src/music-page.mjs');
const terminal=read('../src/viewer-portal-chrome.mjs');
const terminalSSR=read('../src/viewer-portal-ssr.mjs');

// Desktop and mobile share the typographic identity, not the hero geometry.
// Musical "Scripta Lyrica" is the approved source, with a smaller mobile tracking.
test('Approved Rebel Mix eyebrow defines the desktop and mobile reference',()=>{
 assert.match(music,/\.eyebrow\{font-size:11px;letter-spacing:\.12em;text-transform:uppercase;color:var\(--ice\)\}/);
 assert.match(music,/\.hero \.eyebrow\{font-size:11px;letter-spacing:\.09em\}/);
 assert.match(music,/--ice:#A5EBFF/);
 assert.doesNotMatch(music,/\.eyebrow\{[^}]*font-weight:/);
});

test('Home and Terminal introductory kickers adopt Rebel Mix weight, size, color and tracking',()=>{
 assert.match(home,/\.identity\{font-size:11px;letter-spacing:\.12em;font-weight:400;text-transform:uppercase;color:var\(--ice\)\}/);
 assert.match(home,/\.identity\{font-size:11px;letter-spacing:\.09em\}/);
 assert.match(terminal,/\.kg-exterior-hero \.kg-kicker\{font-size:11px;color:#A5EBFF;font-weight:400;letter-spacing:\.12em;text-transform:uppercase\}/);
 assert.match(terminal,/\.kg-exterior-hero \.kg-kicker\{letter-spacing:\.09em\}/);
});

test('Only the labels are restyled, without changing page copy, native board or approved headphones',()=>{
 assert.match(home,/<div class="identity">BLAZE LEITON — VTUBER · VSINGER<\/div>/);
 assert.match(terminalSSR,/KGBlaze · Centro de información/);
 assert.match(music,/KGBlaze · Scripta Lyrica/);
 assert.match(home,/kgblaze-headphones-white\.svg\?v=st39-reference-20261118/);
 assert.match(home,/function synchronizeTwitchPlayer\(\)/);
 assert.match(terminalSSR,/const selectOriginal=l=>/);
});

// Both later surfaces adopt the original ST39 reference; no geometry migration.
const partnerships=read('../src/partnerships-v05-template.mjs');
const timeline=read('../src/timeline-page.mjs');
test('Partnerships and Timeline hero eyebrow match Home, Rebel Mix and Terminal',()=>{
 for(const [src,selector] of [[partnerships,'.p-surface .hero .eyebrow'],[timeline,'.journey-hero .journey-crumb']]){
  assert.ok(src.includes(selector+'{font-size:11px;letter-spacing:.12em;font-weight:400;text-transform:uppercase;color:#A5EBFF}'));
  assert.ok(src.includes(selector+'{font-size:11px;letter-spacing:.09em}'));
 }
 assert.ok(partnerships.includes('.p-surface .hero h1{font-weight:600}'));
 assert.ok(partnerships.includes('transform-origin:100% 100%;transform:scale(1.045)'));
});

test('final desktop hero nudge shifts both layers as one without changing mobile or scale',()=>{assert.ok(partnerships.includes('@media(min-width:761px){.p-surface .hero-art{transform:translate(8px,-14px)}}'));assert.ok(partnerships.includes('transform:translateY(-8px)'));assert.ok(partnerships.includes('transform-origin:100% 100%;transform:scale(1.045)'));});
