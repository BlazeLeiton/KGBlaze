import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {aboutPage,ABOUT_PATH,ABOUT_ASSET_PATHS} from '../src/about-page.mjs';
import {routePortalRequest} from '../src/portal-route.mjs';
const home=readFileSync(new URL('../public/home.html',import.meta.url),'utf8');
test('About Blaze: read-only route, canonical alias and seven real images',()=>{
 assert.equal(ABOUT_PATH,'/about/');
 assert.equal(ABOUT_ASSET_PATHS.size,7);
 const base='https://kgblaze.dpdns.org';
 assert.equal(routePortalRequest(new Request(base+'/about')).response.status,308);
 assert.equal(routePortalRequest(new Request(base+ABOUT_PATH)).isPortal,true);
 assert.equal(routePortalRequest(new Request(base+ABOUT_PATH,{method:'POST'})).response.status,405);
 for(const p of ABOUT_ASSET_PATHS){assert.equal(routePortalRequest(new Request(base+p)).isPortal,true);assert.ok(existsSync(new URL('../public'+p,import.meta.url)),p);}
});
test('About Blaze: shared chrome and trilingual text with image-only controls',()=>{
 for(const l of ['es','en','ja']){
  const html=aboutPage(home,l);
  assert.ok(html.includes('<html lang="'+l+'"'));
  assert.ok(html.includes('id="menu-open"'));assert.ok(html.includes('class="social"'));assert.ok(html.includes('class="social-bottom"'));
  assert.ok(html.includes('id="form-switch"'));assert.ok(html.includes('art-thumb-image'));assert.ok(!html.includes('<small>${e(name)}</small>'));
  assert.ok(html.includes('prefers-reduced-motion'));assert.ok(html.includes('Ayso'));assert.ok(html.includes('starmi_art'));
  assert.ok(html.includes('Lleguemos más lejos juntos'));assert.ok(html.includes('Let\'s reach further together'));assert.ok(html.includes('共に、もっと遠くへ'));
  for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))assert.doesNotThrow(()=>new Function(m[1]));
 }
});
