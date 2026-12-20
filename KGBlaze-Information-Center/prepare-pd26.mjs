/**
 * Cloudflare-only assembly of the event edition. Design files, the event bank
 * and private server rules stay outside Git and the static asset directory.
 * No deployment rights are added. The normal Worker build identity reads KV.
 * On any mismatch stop before publication and leave the live version intact.
 */
import {createHash} from 'node:crypto';
import {brotliDecompressSync} from 'node:zlib';
import {spawnSync} from 'node:child_process';
import {mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
const namespace='cdade4589085402d9da86787ca5d304c';
const parts=[
 "release-37055f701c85ea449a8eaaf82eded93c0a8f7b7bd562fe6e1776e1a057b88c05",
 "release-d44df0ddc5c64150ac6383c62875240fcff26f1ccc8f7cdccba67c32f3ce989e"
];
const digest='90bc3391dd95a754e9a199fb30988261d42aa81b50bda92c01f7418b54f34e59';
const root=fileURLToPath(new URL('.',import.meta.url));
const dest=join(root,'pd26-production');
const hash=data=>createHash('sha256').update(data).digest('hex');
const check=(ok,msg)=>{if(!ok)throw new Error('Padoomsday: '+msg)};
const local=process.env.PD26_RELEASE_DIR;
function get(key){
 let raw;
 if(local)raw=readFileSync(join(local,key),'utf8');
 else{
  const r=spawnSync(process.execPath,[join(root,'node_modules','wrangler','bin','wrangler.js'),'kv','key','get',key,'--namespace-id',namespace,'--remote','--text'],{
   cwd:root,encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:90000,maxBuffer:4*1024*1024
  });
  check(r.status===0,'unable to read private build assets via Wrangler KV (status '+r.status+').');
  raw=r.stdout;
 }
 // Wrangler can emit a banner. Never print a value or a command's raw output.
 const text=raw.split(/\r?\n/).find(v=>v.length>10000 && 'release-'+hash(v)===key);
 check(text,'release part missing or modified.');
 return Buffer.from(text,'base64');
}
const bytes=brotliDecompressSync(Buffer.concat(parts.map(get)),{maxOutputLength:6*1024*1024});
check(hash(bytes)===digest,'release digest mismatch.');
const {modules,overlays}=JSON.parse(bytes.toString('utf8'));
check(Object.keys(overlays).sort().join(',')==='special-event-chrome.mjs,worker.mjs','unexpected overlay.');
const files=new Map();
for(const f of readdirSync(join(root,'src'))){
 if(!f.endsWith('.mjs'))continue;
 let src=readFileSync(join(root,'src',f),'utf8').replaceAll('\r\n','\n');
 if(Object.hasOwn(overlays,f)){
  check(hash(src)===overlays[f].base,'rebase '+f+' before publishing this change.');
  src=overlays[f].source;
 }
 files.set(f,src);
}
for(const [name,source] of Object.entries(modules)){
 check(/^pd26-[a-z0-9-]+\.mjs$/.test(name)&&!files.has(name)&&typeof source==='string','invalid module name or collision.');
 files.set(name,source);
}
check(files.has('worker.mjs')&&files.has('pd26-api.mjs'),'missing entry point.');
mkdirSync(dest,{recursive:true});
for(const [name,source] of files)writeFileSync(join(dest,name),source,{mode:0o600});
console.log('Padoomsday private release verified. Worker ready to bundle.');
