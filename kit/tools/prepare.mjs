import { readFile, mkdir, copyFile, readdir, link } from 'node:fs/promises';
import { constants } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const kit = fileURLToPath(new URL('../', import.meta.url));
const [destination,...flags] = process.argv.slice(2);
if (!destination||flags.some(f=>!['--scene-contract','--check','--hardlink'].includes(f)))
 throw Error('Usage: node prepare.mjs <project/web> [--scene-contract] [--check] [--hardlink]');
const useHardlink=flags.includes('--hardlink');
const readOptional=name=>readFile(path.join(destination,name),'utf8').catch(error=>{
 if(error.code==='ENOENT')return null;
 throw error;
});
const contract=await readOptional('scene-contract.json');
const timeline=await readOptional('timeline.json');
const required=timeline!==null&&JSON.parse(timeline).sceneContractRequired===true;
if(flags.includes('--check')&&required&&contract===null)throw Error('Scene Contract required by timeline; scene-contract.json is missing');
const strict=flags.includes('--scene-contract')||contract!==null||required;
const runtime = path.resolve(kit, '../.cache/videoai/runtime');
const files = ['vfx-smoke.js','vfx-atmosphere.js','vfx-water.js','pbr-materials.js','mocap-layer.js','locomotion-audit.js','tiredfolks-presets.js','grasp-surface.js','textile-maps.js','film-light.js','mouth-surface.js','cinema-bridge.js','motion-dynamics.js','studio-palette.js','art-direction.js','performance-layer.js','body-control.js','acting-studio.js','studio-world.js','meadow-detail.js','active-ragdoll.js','gravity.js','hand-rig.js','gesture.js','celestial.js','cast-design.js','glb-actor.js','rani-motion.js','sculpt.js','surfaces.js','tabby.js','performance-library.js','miniature.js','cloth-motion.js','studio.js','phone-grip.js','human.js','cinema.js','story.js','motion.js', 'paint.js', 'finish.js', 'print-card.js', 'print-look.js', 'direction.js', 'contact-shadow.js',
  'performance-rig.js', 'contact-arm.js', 'actor.js', 'walking-arm.js', 'camera-direction.js', 'volume-rig.js', 'illustrated-turn.js',
  'illustrated-arm.js', 'seated-rig.js', 'stage-clearance.js', 'traffic-rig.js',
  'environment.js', 'ghibli-env.js', 'pet-motion.js', 'anime-look.js'].map(name => [path.join(kit, 'engine', name), name]);
if(strict)files.push([path.join(kit,'engine','scene-contract.js'),'scene-contract.js']);
for(const name of await readdir(path.join(kit,'engine/textures')))if(/^[a-z]+-(albedo|surface)\.png$/.test(name))
 files.push([path.join(kit,'engine/textures',name),path.join('textures',name)])
for(const name of await readdir(path.join(kit,'motion')))if(/^[a-z_]+\.json$/.test(name))
 files.push([path.join(kit,'motion',name),path.join('motion',name)])
const pbrRoot=path.join(kit,'../assets/textures/pbr');
for(const id of await readdir(pbrRoot).catch(()=>[])){
 if(!/^[a-z0-9_]+$/.test(id))continue;
 for(const fn of await readdir(path.join(pbrRoot,id)).catch(()=>[])){
  if(/^(albedo|rough)\.(jpg|png)$/.test(fn)||fn==='normal.png')
   files.push([path.join(pbrRoot,id,fn),path.join('pbr',id,fn)]);
 }
}
for(const name of ['GLTFLoader.js','BufferGeometryUtils.js','three-addons-LICENSE'])
  files.push([path.join(kit,'engine/lib',name),path.join('lib',name)]);
files.push([path.join(kit,'../skills/projectvideo/assets/blocking-clearance.mjs'),'blocking-clearance.mjs']);
for (const name of ['three.module.js', 'three-LICENSE']) files.push([path.join(runtime, name), path.join('lib', name)]);
const fresh = !(await readdir(destination).catch(error=>{
  if(error.code==='ENOENT') return [];
  throw error;
})).length;
if(fresh) files.push([path.join(kit,'tools','videoai.json'),'videoai.json']);
const missing = [];
for (const [source, name] of files) {
  const target = path.resolve(destination, name);
  const input = await readFile(source);
  let existing;
  try { existing = await readFile(target); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  if (!existing) missing.push([source, target]);
  else if (!input.equals(existing)) throw Error('Local file differs. Preserve or merge the project version: ' + target);
}
if(flags.includes('--check')&&missing.length)throw Error('Stage is missing '+missing.length+' canonical files: '+missing.map(([,target])=>path.basename(target)).join(', '));
let linked = 0, copied = 0;
for (const [source, target] of missing) {
  await mkdir(path.dirname(target), { recursive: true });
  if (useHardlink) {
    try { await link(source, target); linked++; }
    catch { await copyFile(source, target, constants.COPYFILE_EXCL); copied++; }
  } else {
    await copyFile(source, target, constants.COPYFILE_EXCL); copied++;
  }
}
const detail = useHardlink ? `hardlinked ${linked}, copied ${copied}` : `copied ${copied}`;
console.log(`Prepared ${files.length} files, ${detail}.`);
