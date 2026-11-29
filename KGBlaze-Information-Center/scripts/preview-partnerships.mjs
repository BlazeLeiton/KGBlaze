import {readFile,stat} from 'node:fs/promises';
import {createServer} from 'node:http';
import {fileURLToPath} from 'node:url';
import {resolve,extname,sep} from 'node:path';
import {partnershipsPage} from '../src/partnerships-page.mjs';
import {projectPartnershipsAudience} from '../src/partnerships-projection.mjs';
const root=fileURLToPath(new URL('../public/',import.meta.url)),home=await readFile(resolve(root,'home.html'),'utf8');
const input=process.argv[2]?JSON.parse(await readFile(resolve(process.argv[2]),'utf8')):null;
const audience=projectPartnershipsAudience(input);
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2'};
createServer(async(req,res)=>{
 try{
  if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405);return res.end();}
  const u=new URL(req.url,'http://127.0.0.1:8788'),path=u.pathname;
  if(path==='/'||path==='/partnerships/'||path==='/partnerships/portfolio/'){
   const html=partnershipsPage(home,u.searchParams.get('lang')||'es',path.includes('/portfolio/'),audience);
   res.writeHead(200,{'Content-Type':types['.html'],'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'});return res.end(req.method==='HEAD'?undefined:html);
  }
  const f=resolve(root,'.'+decodeURIComponent(path));
  if(!f.startsWith(root.endsWith(sep)?root:root+sep)||!(await stat(f)).isFile()){res.writeHead(404);return res.end();}
  res.writeHead(200,{'Content-Type':types[extname(f)]||'application/octet-stream','X-Content-Type-Options':'nosniff'});res.end(req.method==='HEAD'?undefined:await readFile(f));
 }catch{res.writeHead(404);res.end();}
}).listen(8788,'127.0.0.1',()=>console.log('Partnerships review: http://127.0.0.1:8788/partnerships/ (local only)'));
