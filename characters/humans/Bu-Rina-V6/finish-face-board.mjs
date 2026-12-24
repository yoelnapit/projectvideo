import {createServer} from 'node:http';
import {createReadStream, statSync, realpathSync, writeFileSync} from 'node:fs';
import {pathToFileURL, fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import path from 'node:path';
import {homedir} from 'node:os';
const require=createRequire(import.meta.url);
const {chromium}=require(path.join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));
const d=path.dirname(fileURLToPath(import.meta.url)), root=realpathSync(path.join(d,'studio'));
const ext={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.glb':'model/gltf-binary'};
const local=createServer((q,r)=>{
 try{
   const url=new URL(q.url,'http://127.0.0.1');
   const p=realpathSync(path.resolve(root,'.'+decodeURIComponent(url.pathname)));
   const rel=path.relative(root,p);
   if(!rel||rel==='..'||rel.startsWith('..'+path.sep)||path.isAbsolute(rel)||!statSync(p).isFile())throw Error('not in studio');
   r.writeHead(200,{'Content-Type':ext[path.extname(p)]||'application/octet-stream'});
   createReadStream(p).on('error',()=>r.destroy()).pipe(r);
 }catch{r.writeHead(404).end();}
});
await new Promise((ok,err)=>{local.once('error',err);local.listen(0,'127.0.0.1',ok);});
let b;
try{
  b=await chromium.launch({headless:true,executablePath:'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const board=await b.newPage({viewport:{width:2160,height:1470}});
  await board.goto(pathToFileURL(path.join(d,'face-board.html')).href,{waitUntil:'load'});
  const ok=await board.evaluate(async()=>{await document.fonts.ready;return [...document.images].every(x=>x.complete&&x.naturalWidth>=800);});
  if(!ok)throw Error('One or more board renders did not load');
  await board.screenshot({path:path.join(d,'Bu-Rina-V6-studi-wajah.png'),type:'png'});
  await board.close();
  const p=await b.newPage({viewport:{width:450,height:800}});
  let ex;
  p.on('pageerror',e=>{ex=e;});
  await p.goto('http://127.0.0.1:'+local.address().port+'/index.html?w=450');
  await p.waitForFunction(()=>window.ready,null,{timeout:20000});
  if(ex)throw ex;
  const qa=await p.evaluate(()=>window.audit);
  writeFileSync(path.join(d,'face-study-projectvideo-qa.json'),JSON.stringify({V5:qa[0],V6:qa[1]},null,2));
  console.log(JSON.stringify({V5:qa[0],V6:qa[1]}));
}finally{if(b)await b.close();local.close();}
