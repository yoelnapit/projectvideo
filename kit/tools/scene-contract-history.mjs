// Optional live fixture: renderer's Chromium/Three scene setup, no image/file writes.
// For historical projects still present. In-memory instrumentation exposes only audit geometry.
import assert from 'node:assert/strict';
import path from 'node:path';
import {homedir} from 'node:os';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {createServer} from 'node:http';
import {readFile,realpath} from 'node:fs/promises';
import {existsSync} from 'node:fs';
const repo=fileURLToPath(new URL('../../',import.meta.url));
const local=(...p)=>path.join(repo,'projects',...p);
const {chromium}=createRequire(import.meta.url)(process.env.VIDEOAI_PLAYWRIGHT||
 [path.join(path.dirname(path.dirname(process.execPath)),'node_modules','playwright'),
  path.join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')].find(existsSync)||'playwright');
const chrome=path.join(process.env.ProgramFiles??'C:/Program Files','Google/Chrome/Application/chrome.exe');
const candidate=process.env.VIDEOAI_CHROME||(existsSync(chrome)?chrome:undefined);
const auditModule=await readFile(new URL('../engine/scene-contract.js',import.meta.url),'utf8');
const v2surface=await readFile(local('tiredfolks-the-squeaky-cart-v2','web/cart-surface-audit.mjs'),'utf8');
const cartSlug='tiredfolks-the-squeaky-cart';
const gripExtension=`
import {posedGrip,measureSceneContract} from '/phase1-audit.js';
window.phase1=async()=>{
 const pads=['palm','thumb','index','middle','ring','little'], hand=glove.L;
 const zones=hand.zoneIds??Object.fromEntries(pads.map(k=>[k,[]]));
 if(!hand.zoneIds){
  const a=hand.mesh.geometry.attributes;
  for(let i=0;i<a.position.count;i+=9){
   const j=a.skinIndex.getX(i);
   if(j===0&&a.position.getY(i)>.014&&a.position.getY(i)<.055&&a.position.getZ(i)>.005)zones.palm.push(i);
   else if(j>=1&&(j%3===0||j===2))zones[pads[Math.ceil(j/3)]].push(i);
  }
 }
 const patches=Object.fromEntries(pads.map(p=>[p,{mesh:hand.mesh,indices:zones[p]}]));
 const checks=[{id:'cart',start:25,end:26},{id:'basket',start:474,end:475}].map(x=>({...x,kind:'grip',pads,
  maxGapMM:4,maxPenetrationMM:3.2,maxDriftMM:4,opposition:{pads:['thumb','index'],minDegrees:110}}));
 const logs=[];
 const report=await measureSceneContract({version:1,checks},{frames:TL.frames,fps:TL.fps,selection:[25,26,474,475],observe(frame,[id]){
  const old=stage(frame,true),item=id==='basket'?basket:blue.C,
    y=id==='basket'?.428:blue.handleY,z=id==='basket'?0:blue.handleZ;
  const inv=new T.Matrix4().makeTranslation(0,-y,-z).multiply(item.matrixWorld.clone().invert());
  const obs=posedGrip({inverse:inv,radius:id==='basket'?.013:.019,halfLength:id==='basket'?.102:.282,
   patches,anchor:V(...old.handL)});
  logs.push({f:frame,legacyIssues:old.issues.length,palm:obs?.pads?.palm});
  return {[id]:obs};
 }});
 return {report,logs};
};`;
const cart1Extension=`
import {cartSurfaceAudit} from '/phase1-cart-surface.mjs';
const historicalSurface=cartSurfaceAudit(B,glove,room);
window.phase1=()=>[49,414,433,444,478].map(f=>{
 const r=stage(f,true),s=historicalSurface(f,r);
 return {f,old:r.issues,sampled:s.hits};
});`;
const doorExtension=`
import {sweptAabb} from '/phase1-audit.js';
window.phase1=()=>{
 const P=V(),rows=[];
 function collect(f,forced){
  const r=stage(f,true,{fast:true,forceClosed:forced}),pts=[];
  for(const {m,ids} of observations[forced?1:0])if(m.visible)for(const i of ids){
   m.getVertexPosition(i,P).applyMatrix4(m.matrixWorld);const p=P.toArray();pts.push({min:p,max:p});
  }
  const leaves=[set.doorL,set.doorR].map(d=>({min:[d.position.x-.455,.038,-.024],max:[d.position.x+.455,2.427,.024]}));
  return {r,pts,leaves};
 }
 for(const [first,last,force] of [[454,458,false],[420,421,true]]){
  let prior=null,hitSegments=0,tested=0,min=Infinity;
  for(let f=first;f<=last;f+=.5){
   const q=collect(f,force);
   min=Math.min(min,q.r.surface[force?1:0].min);
   if(prior){
    if(prior.pts.length!==q.pts.length)throw Error('Fixture mesh sample set changed');
    let hit=false;
    for(let i=0;i<q.pts.length;i++)for(let l=0;l<2;l++){
     tested++;if(sweptAabb(prior.leaves[l],q.leaves[l],prior.pts[i],q.pts[i])?.hit)hit=true;
    }
    if(hit)hitSegments++;
   }
   prior=q;
  }
  rows.push({first,last,force,hitSegments,tested,minMM:min*1000});
 }
 return rows;
};`;
async function probe(slug,extension,browser){
 const web=await realpath(local(slug,'web'));
 const types={'.html':'text/html','.json':'application/json','.js':'text/javascript','.mjs':'text/javascript'};
 const server=createServer(async(req,res)=>{
  try{
   const url=new URL(req.url,'http://localhost').pathname;
   if(url==='/phase1-audit.js'||url==='/phase1-cart-surface.mjs'){
    res.setHeader('content-type','text/javascript');res.end(url.endsWith('.js')?auditModule:v2surface);return;
   }
   const file=await realpath(path.join(web,url.slice(1)));
   if(!file.startsWith(web+path.sep))throw Error('Outside fixture');
   const data=await readFile(file);
   res.setHeader('content-type',types[path.extname(file)]??'application/octet-stream');
   res.end(url==='/scene.mjs'?data.toString('utf8')+'\n'+extension:data);
  }catch{res.writeHead(404).end();}
 });
 await new Promise((yes,no)=>{server.once('error',no);server.listen(0,'127.0.0.1',yes);});
 const page=await browser.newPage({viewport:{width:360,height:640}});
 try{
  let error;page.on('pageerror',e=>{error=e;});
  await page.goto('http://127.0.0.1:'+server.address().port+'/index.html?w=360');
  await page.waitForFunction(()=>window.phase1||window.errorMessage,{timeout:30000});
  if(error)throw error;
  return await page.evaluate(()=>window.phase1());
 }finally{await page.close();await new Promise(yes=>server.close(yes));}
}
const browser=await chromium.launch({executablePath:candidate,args:['--enable-gpu']});
try{
 const results={
  cartV5:await probe(cartSlug+'-v5',gripExtension,browser),
  cartV6:await probe(cartSlug+'-v6',gripExtension,browser),
  cartV1:await probe(cartSlug,cart1Extension,browser),
  doorV4:await probe('tiredfolks-the-automatic-door-v4',doorExtension,browser),
 };
 const compact=({report,logs})=>({logs,checks:report.checks.map(({id,status,worstGapMM,worstPenetrationMM,worstDriftMM})=>({id,status,worstGapMM,worstPenetrationMM,worstDriftMM}))});
 console.log(JSON.stringify({
  cartV5:compact(results.cartV5),cartV6:compact(results.cartV6),
  cartV1:results.cartV1.map(x=>({frame:x.f,legacyIssues:x.old.length,hits:Object.fromEntries(
   Object.entries(x.sampled).filter(([,v])=>v.d<-.015).map(([id,v])=>[id,1000*v.d]))})),
  doorV4:results.doorV4
 },null,2));
 assert.ok(results.cartV5.report.checks.every(x=>x.status==='fail'&&x.failures.some(f=>f.reason==='positive gap')));
 assert.ok(results.cartV6.report.checks.every(x=>x.status==='pass'));
 assert.ok(results.cartV1.find(x=>x.f===433).sampled['teal.handR.cage-interior']?.d<-.03);
 assert.ok(results.cartV1.find(x=>x.f===433).sampled['teal.sleeve.grille']?.d<-.005);
 assert.equal(results.doorV4[0].hitSegments,0);
 assert.ok(results.doorV4[1].hitSegments>0);
}finally{await browser.close();}
