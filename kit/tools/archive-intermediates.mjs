/**
 * List (dry-run by default) or optionally remove large intermediate character dump GLBs
 * (e.g. *Raw.glb, *Base.glb, *BaseRaw.glb, *Candidate.glb) outside characters/<kind>/models/.
 * Never touches models/, .blend files, textures, scripts, or projects/.
 *
 * Usage:
 *   node kit/tools/archive-intermediates.mjs          # dry-run report only
 *   node kit/tools/archive-intermediates.mjs --clean  # delete listed intermediates
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHARS = path.join(ROOT, 'characters');
const CLEAN = process.argv.includes('--clean');
const INCLUDE_CACHE = process.argv.includes('--cache');
const INCLUDE_FRAMES = process.argv.includes('--frames');
const PATTERN = /(?:Raw|Base|BaseRaw|Candidate|Final2?)\.glb$/i;
const CACHE_TARGETS = ['.cache/studio-benchmark', '.cache/studio-upgrade'];

function dirSize(dir) {
  let bytes = 0;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    bytes += ent.isDirectory() ? dirSize(full) : fs.statSync(full).size;
  }
  return bytes;
}

const hits = [];
function walk(dir) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (ent.name === 'models' || ent.name === 'web') continue;
      walk(full);
    } else if (PATTERN.test(ent.name)) {
      const sz = fs.statSync(full).size;
      hits.push({ full, rel: path.relative(ROOT, full), size: sz });
    }
  }
}

walk(CHARS);
hits.sort((a, b) => b.size - a.size);
const totalMB = hits.reduce((s, h) => s + h.size, 0) / 1e6;
console.log(`${CLEAN ? 'CLEANING' : 'DRY-RUN'}: found ${hits.length} intermediate GLBs (${totalMB.toFixed(1)} MB)`);
for (const h of hits) {
  console.log(`  ${(h.size / 1e6).toFixed(2).padStart(6)} MB  ${h.rel}`);
  if (CLEAN) fs.unlinkSync(h.full);
}
if (!CLEAN && hits.length) {
  console.log('Re-run with --clean to remove these intermediate dumps (models/ and .blend files are untouched).');
}

if (INCLUDE_CACHE) {
  const existing = CACHE_TARGETS.map(rel => path.join(ROOT, rel)).filter(p => fs.existsSync(p));
  const cBytes = existing.reduce((s, p) => s + dirSize(p), 0);
  console.log(`${CLEAN ? 'CLEANING CACHE' : 'DRY-RUN CACHE'}: ${existing.length} dirs (${(cBytes / 1e6).toFixed(1)} MB)`);
  for (const p of existing) {
    console.log(`  ${(dirSize(p) / 1e6).toFixed(1).padStart(7)} MB  ${path.relative(ROOT, p)}`);
    if (CLEAN) fs.rmSync(p, { recursive: true, force: true });
  }
  if (!CLEAN && existing.length) {
    console.log('Re-run with --cache --clean to remove benchmark/upgrade caches (models/, .blend, and projects/ are untouched).');
  }
}

if (INCLUDE_FRAMES) {
  const projRoot = path.join(ROOT, 'projects');
  const frameDirs = [];
  function findMp4s(dir, out = []) {
    if (!fs.existsSync(dir)) return out;
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) findMp4s(full, out);
      else if (ent.name.endsWith('.mp4') && fs.statSync(full).size >= 100 * 1024) out.push(ent.name);
    }
    return out;
  }
  function findFrameDirs(dir, mp4Name) {
    if (!fs.existsSync(dir)) return;
    let count = 0;
    let sz = 0;
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) findFrameDirs(full, mp4Name);
      else if (/^f\d+\.jpg$/i.test(ent.name)) {
        count++;
        sz += fs.statSync(full).size;
      }
    }
    if (count > 0) frameDirs.push({ dir, rel: path.relative(ROOT, dir), count, size: sz, mp4: mp4Name });
  }
  if (fs.existsSync(projRoot)) {
    for (const ent of fs.readdirSync(projRoot, { withFileTypes: true })) {
      if (!ent.isDirectory()) continue;
      const outDir = path.join(projRoot, ent.name, 'out');
      const mp4s = findMp4s(outDir);
      if (!mp4s.length) continue;
      findFrameDirs(outDir, mp4s[0]);
    }
  }
  frameDirs.sort((a, b) => b.size - a.size);
  const fBytes = frameDirs.reduce((s, x) => s + x.size, 0);
  console.log(`${CLEAN ? 'CLEANING FRAMES' : 'DRY-RUN FRAMES'}: ${frameDirs.length} dirs with verified .mp4 (${(fBytes / 1e6).toFixed(1)} MB)`);
  for (const x of frameDirs) {
    console.log(`  ${(x.size / 1e6).toFixed(1).padStart(7)} MB  (${String(x.count).padStart(4)} jpg)  ${x.rel}  [safe: ${x.mp4}]`);
    if (CLEAN) {
      for (const f of fs.readdirSync(x.dir)) {
        if (/^f\d+\.jpg$/i.test(f)) fs.unlinkSync(path.join(x.dir, f));
      }
    }
  }
  if (!CLEAN && frameDirs.length) {
    console.log('Re-run with --frames --clean to remove rendered JPG frames for projects that already have a verified MP4.');
  }
}
