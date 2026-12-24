import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {unlink} from 'node:fs/promises'
import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync, realpathSync } from 'node:fs';
import { readFile, stat, writeFile } from 'node:fs/promises';
import { frameCache } from './frame-cache.mjs';
import { validateSceneContract } from '../engine/scene-contract.js';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import path from 'node:path';
import { homedir } from 'node:os';

const framePattern = /^\d+(?:-\d+)?(?:,\d+(?:-\d+)?)*$/;
const rawCli = process.argv.slice(2);
const draft = rawCli.includes('--draft');
const cli = rawCli.filter(a => a !== '--draft');
const legacy = cli.length > 1 && framePattern.test(cli[1]);
const [web, output, specification, width = draft ? '540' : '1080', quality = draft ? '.82' : '.94'] = legacy
  ? [process.env.WEB || 'web', cli[0], cli[1], draft ? '540' : '1080', cli[3]]
  : cli;
const step = legacy ? Number(cli[2] ?? 1) : 1;
if (!web || !output || !specification || !framePattern.test(specification) || !Number.isSafeInteger(step) || step < 1
    || !Number.isInteger(Number(width)) || Number(width) < 16 || !(Number(quality) > 0 && Number(quality) <= 1)) {
  throw new Error('Usage: node render.mjs <web> <output> <0,25,50-90> [width=1080] [jpeg-quality=.94] [--draft]');
}
const frameSet = new Set();
for (const range of specification.split(',')) {
  const [start, end = start] = range.split('-').map(Number);
  if (!Number.isSafeInteger(end) || end < start) throw new Error('Invalid frame range: ' + range);
  for (let frame = start; frame <= end; frame += step) frameSet.add(frame);
}

const root = realpathSync(web);
const dest = path.resolve(output);
mkdirSync(dest, { recursive: true });
const require = createRequire(import.meta.url);
const bundled = path.join(path.dirname(path.dirname(process.execPath)), 'node_modules', 'playwright');
const runtime = path.join(homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const { chromium } = require(process.env.VIDEOAI_PLAYWRIGHT || [bundled, runtime].find(p=>existsSync(p)) || 'playwright');
const chrome = path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Google', 'Chrome', 'Application', 'chrome.exe');
const executablePath = process.env.VIDEOAI_CHROME || (process.platform === 'win32' && existsSync(chrome) ? chrome : undefined);
const software = process.env.VIDEOAI_SOFTWARE === '1';
import {auditSound} from './recorded-steps.mjs';
const audit = process.env.VIDEOAI_AUDIT === '1';
const config = path.join(root,'videoai.json');
const defaults = existsSync(config) ? JSON.parse(await readFile(config,'utf8')) : {};
// Optional per-frame colour grades live outside the served web root.
// Only the selected frame receives its grade, so other receipts remain valid.
const grades=defaults.localGrades===true
  ? JSON.parse(await readFile(path.join(root,'../inputs/grades.json'),'utf8')) : {};
if(!grades||Array.isArray(grades)||typeof grades!=='object')throw Error('Expected frame grades');
const shotFile=path.join(root,'../inputs/shot-grades.json')
if(defaults.shotGrades===true&&existsSync(shotFile)){
 const {shots}=JSON.parse(await readFile(path.join(root,'timeline.json'),'utf8'))
 const overrides=JSON.parse(await readFile(shotFile,'utf8'))
 if(!overrides||typeof overrides!=='object'||Array.isArray(overrides))throw Error('Expected shot grades')
 for(const [id,values] of Object.entries(overrides)){
  const matches=shots.filter(s=>String(s.id)===id)
  if(matches.length!==1||!values||typeof values!=='object'||Array.isArray(values))throw Error('Invalid grade for shot '+id)
  const {start,end}=matches[0]
  for(let f=start;f<end;f++)grades[f]={...values,...grades[f]}
 }
}
for(const [frame,g] of Object.entries(grades)){
 if(!/^(0|[1-9][0-9]*)$/.test(frame)||!g||typeof g!=='object'||Array.isArray(g)||
    Object.entries(g).some(([key,val])=>!['sat','vig'].includes(key)||!Number.isFinite(val)||val<0||val>2))
   throw Error('Invalid grade for frame '+frame);
}
const contractPath=path.join(root,'scene-contract.json');
const contractBytes=existsSync(contractPath)?await readFile(contractPath):null;
const timelineFile=path.join(root,'timeline.json');
const contractTimeline=existsSync(timelineFile)?JSON.parse(await readFile(timelineFile,'utf8')):null;
if(contractTimeline?.sceneContractRequired===true&&!contractBytes)
 throw Error('Scene Contract is required by the timeline; scene-contract.json is missing.');
let contract, contractEngineHash;
if(contractBytes){
 if(!contractTimeline)throw Error('Scene Contract requires timeline.json.');
 contract=validateSceneContract(JSON.parse(contractBytes),contractTimeline.frames);
 const canonical=await readFile(new URL('../engine/scene-contract.js',import.meta.url));
 const staged=await readFile(path.join(root,'scene-contract.js'));
 if(!staged.equals(canonical))throw Error('Scene Contract evaluator drift; prepare an isolated matching stage.');
 contractEngineHash=createHash('sha256').update(staged).digest('hex');
}
const checked = !audit && (!!contract || defaults.checkBeforeRender === true || process.env.VIDEOAI_CHECK === '1');
const args = software ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--enable-gpu'];
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.wav': 'audio/wav', '.svg': 'image/svg+xml' };
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://127.0.0.1');
    const target = realpathSync(path.resolve(root, '.' + decodeURIComponent(url.pathname)));
    const rel = path.relative(root, target);
    if (!rel || rel === '..' || rel.startsWith('..' + path.sep) || path.isAbsolute(rel) || !(await stat(target)).isFile()) {
      res.writeHead(404).end();
      return;
    }
    res.setHeader('Content-Type', types[path.extname(target)] || 'application/octet-stream');
    createReadStream(target).on('error', () => res.destroy()).pipe(res);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((resolve, reject) => {
  server.once('error', reject);
  server.listen(0, '127.0.0.1', resolve);
});

let browser;
try {
  browser = await chromium.launch({ executablePath, args });
  const page = await browser.newPage({ viewport: { width: Number(width), height: Math.round(Number(width) * 16 / 9) } });
  await page.addInitScript(() => {
    document.addEventListener('webglcontextlost', () => { window.videoaiContextLost = true; }, true);
  });
  let pageError;
  page.on('pageerror', error => { pageError = error; });
  await page.goto('http://127.0.0.1:' + server.address().port + '/index.html?w=' + width + (process.env.HASH || ''));
  await page.waitForFunction(() => window.ready || window.errorMessage, null, { timeout: 15000 });
  if (pageError) throw pageError;
  const startupError = await page.evaluate(() => window.errorMessage);
  if (startupError) throw Error(String(startupError));
  let completed = 0, reused = 0;
  if (audit || checked) {
    const result = await page.evaluate(frames => {
      if (typeof window.inspectFrame !== 'function') throw Error('Audit requires window.inspectFrame(frame).');
      const failures = [], plants=[], grips=[];
      let failureCount = 0;
      for (const frame of frames) {
        const issues = window.inspectFrame(frame);
        if(window.gripContacts)for(const contact of window.gripContacts())grips.push({frame,...contact})
        if(window.samplePlants) plants.push(window.samplePlants());
        if (!Array.isArray(issues)) throw Error('inspectFrame(frame) must return an array of issues.');
        if (issues.length) {
          failureCount++;
          if (failures.length < 12) failures.push({ frame, issues });
        }
      }
      return { plants, grips, audited: frames.length, failureCount, failures };
    }, [...frameSet]);
    if (pageError) throw pageError;
    const review=await page.evaluate(()=>window.cameraReview)
    const work=path.join(root,'../work')
    if(review&&existsSync(work))await writeFile(path.join(work,'camera-review.json'),JSON.stringify(review))
    if(contract){
      const report=await page.evaluate(async ({spec,fps,frames,selection})=>{
        const {measureSceneContract}=await import('/scene-contract.js');
        return measureSceneContract(spec,{fps,frames,selection,observe:window.sampleSceneContract});
      },{spec:contract,fps:contractTimeline.fps,frames:contractTimeline.frames,selection:[...frameSet]});
      report.evaluatorSha256=contractEngineHash;
      report.contractSha256=createHash('sha256').update(contractBytes).digest('hex');
      const receipt=path.join(existsSync(work)?work:dest,'scene-contract-review.json');
      await writeFile(receipt,JSON.stringify(report,null,2));
      console.log('Scene Contract '+report.status+' ('+report.blocking+' blocked); '+receipt);
      if(report.blocking)result.failureCount+=report.blocking;
    }
    if(!result.failureCount) auditSound(root,[...frameSet],result.plants);
    if(existsSync(work)&&result.grips.length)await writeFile(path.join(work,'grip-review.json'),JSON.stringify({samples:result.grips,flags:result.grips.filter(r=>r.fault||Math.abs(r.gapMM)>1.5)}))
    delete result.grips
    delete result.plants;
    console.log(JSON.stringify(result, null, 2));
    if (result.failureCount) process.exitCode = 1;
  }
  if (!audit && !process.exitCode) {
    if (checked) {
      await page.reload();
      await page.waitForFunction(() => window.ready || window.errorMessage);
      if (pageError) throw pageError;
      const error = await page.evaluate(() => window.errorMessage);
      if (error) throw Error(String(error));
    }
    // Correct whole shots only. Re-evaluate the same pixels before accepting a change.
    const diagnostics=await page.evaluate(()=>{
      const canvas=document.querySelector('canvas'),gl=canvas.getContext('webgl2')||canvas.getContext('webgl')
      const ext=gl?.getExtension('WEBGL_debug_renderer_info')
      const renderer=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'unknown'
      const result=[]
      for(const {start,end} of window.exposureShots??[]){
        const probe=document.createElement('canvas')
        probe.width=36;probe.height=64
        const ctx=probe.getContext('2d',{willReadFrequently:true})
        const frames=[...new Set([.2,.5,.8].map(t=>start+Math.floor((end-start)*t)))]
        const measure=(frame,exposure)=>{
          window.renderFrame(frame,{exposure})
          ctx.drawImage(canvas,0,0,36,64)
          const pixels=ctx.getImageData(6,10,24,44).data
          let light=0,clip=0
          for(let i=0;i<pixels.length;i+=4){
            const l=(pixels[i]*.2126+pixels[i+1]*.7152+pixels[i+2]*.0722)/255
            light+=l;clip+=l<.018||l>.982
          }
          return {light:light/1056,clip:clip/1056}
        }
        const sample=gain=>{
          const values=frames.map(f=>measure(f,gain))
          const light=values.map(o=>o.light).sort((a,b)=>a-b)[Math.floor(values.length/2)]
          return {light,clip:Math.max(...values.map(v=>v.clip)),values}
        }
        const before=sample(1)
        const gain=before.light<.24?1.16:before.light>.78?.86:1
        const after=gain===1?before:sample(gain)
        const improved=Math.abs(after.light-.48)<Math.abs(before.light-.48)&&after.values.every((v,i)=>v.clip<=before.values[i].clip&&Math.abs(v.light-.48)<=Math.abs(before.values[i].light-.48)+.01)
        result.push({start,end,frames,before,after,exposure:improved?gain:1})
      }
      return {renderer,result,probes:window.probeStats}
    })
    if(pageError)throw pageError
    if(existsSync(path.join(root,'../work')))await writeFile(path.join(root,'../work/render-review.json'),JSON.stringify(diagnostics))
    for(const {start,end,exposure} of diagnostics.result)if(exposure!==1){
      for(let frame=start;frame<end;frame++)grades[frame]={...grades[frame],exposure}
    }
    const mode=process.env.PROJECTVIDEO_BLENDER
    if(mode&&!['eevee','cycles','scene'].includes(mode))throw Error('Unsupported Blender mode')
    const pending=[]
    const flush=async()=>{
      if(!pending.length)return
      const samples=Number(process.env.PROJECTVIDEO_SAMPLES??(draft?8:24))
      if(!Number.isInteger(samples)||samples<1||samples>1024)throw Error('Invalid sample count')
      const bin=process.env.BLENDER_BIN||'C:/Program Files/Blender Foundation/Blender 5.1/blender.exe'
      execFileSync(bin,['-b','--factory-startup','--python-exit-code','1','-P',fileURLToPath(new URL('./cinema-render.py',import.meta.url)),'--',mode,String(samples),...pending],{stdio:'inherit',windowsHide:true})
      for(const target of pending){
        if(!(await stat(target+'.png')).size)throw Error('Missing composite')
        for(const suffix of ['.scene.json','.mask.png','.light.png'])await unlink(target+suffix)
      }
      pending.length=0
    }
    const bake=!!mode||process.env.PROJECTVIDEO_BAKE==='1'
    if(bake&&!checked)throw Error('Cinema requires frame audit')
    const resume = !bake && (process.env.VIDEOAI_RESUME ?? process.env.RESUME ?? (defaults.resume ? '1' : '0')) === '1';
    const cache = await frameCache(root, realpathSync(dest), {
      width, quality, software, gpu:diagnostics.renderer, browser: browser.version(), hash: process.env.HASH || '',
      renderer: await readFile(new URL('./render.mjs', import.meta.url), 'utf8'),
      cache: await readFile(new URL('./frame-cache.mjs', import.meta.url), 'utf8')
    });
    for (const frame of frameSet) {
      const target = path.join(dest, 'f' + String(frame).padStart(4, '0') + '.jpg');
      const grade=grades[frame]??null;
      if (resume && await cache.matches(target,grade)) reused++;
      else {
        const data = await page.evaluate(([frame, quality, probe, grade]) => {
          if (window.errorMessage) throw new Error(window.errorMessage);
          const canvas = document.querySelector('canvas');
          const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
          if (window.videoaiContextLost || gl?.isContextLost()) throw Error('WebGL context lost before frame ' + frame);
          window.DEBUG_ND = location.hash === '#nd';
          window.DEBUG_E = location.hash === '#e';
          canvas.videoaiProbe=probe;
          canvas.videoaiStage=null;
          if(grade)window.renderFrame(frame,grade);else window.renderFrame(frame);
          if(probe){
            const stage=canvas.videoaiStage;
            if(!stage)throw Error('Frame '+frame+' skipped createFinish.render for the scene camera.');
            if(!stage.solids || !(stage.range>1e-5))
              throw Error('Frame '+frame+' needs volume and distinct scene depths. '+JSON.stringify(stage));
          }
          const data = canvas.toDataURL('image/jpeg', quality);
          if (gl?.isContextLost() || !data.startsWith('data:image/jpeg;base64,')) throw Error('Frame capture failed: ' + frame);
          return data.split(',')[1];
        }, [frame, Number(quality), defaults.checkStage === true,grade]);
        if (pageError) throw pageError;
        if(bake){
          const {mask,...snap}=await page.evaluate(mode=>window.captureCinema(mode==='scene'?'scene':mode==='cycles'),mode)
          await writeFile(target+'.mask.png',Buffer.from(mask,'base64'))
          await writeFile(target+'.scene.json',JSON.stringify(snap))
        }
        await cache.save(target, Buffer.from(data, 'base64'),grade);
      }
      if(mode){pending.push(target);if(pending.length===8)await flush()}
      if (++completed % 100 === 0) console.log(completed + '/' + frameSet.size);
    }
    await flush()
    console.log('Rendered ' + (completed - reused) + ', reused ' + reused + ' frames at width ' + width + '.');
    // Lightweight non-breaking guard for custom scenes inside projects/<slug>/web
    const normRoot = root.replace(/\\/g, '/');
    const sceneFile = path.join(root, 'scene.mjs');
    if (/\/projects\/[^/]+\/web$/i.test(normRoot) && existsSync(sceneFile)) {
      const src = await readFile(sceneFile, 'utf8');
      const missing = ['solveBody', 'inspectBlocking', 'inspectHands'].filter(fn => !src.includes(fn));
      if (missing.length) {
        console.warn('WARN: scene.mjs skips recommended production guards: ' + missing.join(', '));
      }
    }
  }
} finally {
  if (browser) await browser.close();
  await new Promise(resolve => server.close(resolve));
}
