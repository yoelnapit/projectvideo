/**
 * Zero-dependency glTF/GLB compactor & header sanitizer.
 * Rebuilds the binary chunk keeping ONLY referenced bufferViews, drops unused materials,
 * and syncs header extensionsUsed strictly with extensions referenced by used materials.
 * Preserves 100% of geometry, vertex order, UVs, tangents, skinning, morphs, images, and extras bit-for-bit.
 *
 * Usage:
 *   node kit/tools/compact-glb.mjs <in.glb> <out.glb>
 *   node kit/tools/compact-glb.mjs <model.glb> --in-place [--backup <dir>]
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export function compactGlbBuffer(buf) {
  if (buf.length < 28 || buf.readUInt32LE(0) !== 0x46546c67) {
    throw new Error('Not a valid binary GLB');
  }
  const jl = buf.readUInt32LE(12);
  const g = JSON.parse(buf.subarray(20, 20 + jl).toString('utf8'));
  const bl = buf.readUInt32LE(20 + jl);
  const bin = buf.subarray(28 + jl, 28 + jl + bl);

  // 1) Collect referenced materials & remap cleanly
  const usedMatOld = new Set();
  for (const m of g.meshes || []) for (const p of m.primitives || []) {
    if (p.material != null) usedMatOld.add(p.material);
  }
  const oldMats = g.materials || [];
  const matMap = new Map();
  const newMats = [];
  for (let i = 0; i < oldMats.length; i++) {
    if (!usedMatOld.has(i)) continue;
    matMap.set(i, newMats.length);
    newMats.push(oldMats[i]);
  }
  for (const m of g.meshes || []) for (const p of m.primitives || []) {
    if (p.material != null) p.material = matMap.get(p.material);
  }
  g.materials = newMats;

  // 1b) Collect referenced accessors (primitives, morph targets, skin inverseBindMatrices, animation samplers)
  const usedAccOld = new Set();
  for (const m of g.meshes || []) for (const p of m.primitives || []) {
    if (p.indices != null) usedAccOld.add(p.indices);
    if (p.attributes) for (const idx of Object.values(p.attributes)) usedAccOld.add(idx);
    for (const t of p.targets || []) for (const idx of Object.values(t)) usedAccOld.add(idx);
  }
  for (const s of g.skins || []) {
    if (s.inverseBindMatrices != null) usedAccOld.add(s.inverseBindMatrices);
  }
  for (const anim of g.animations || []) {
    for (const samp of anim.samplers || []) {
      if (samp.input != null) usedAccOld.add(samp.input);
      if (samp.output != null) usedAccOld.add(samp.output);
    }
  }
  const oldAccs = g.accessors || [];
  const accMap = new Map();
  const newAccs = [];
  for (let i = 0; i < oldAccs.length; i++) {
    if (!usedAccOld.has(i)) continue;
    accMap.set(i, newAccs.length);
    newAccs.push(oldAccs[i]);
  }
  for (const m of g.meshes || []) for (const p of m.primitives || []) {
    if (p.indices != null) p.indices = accMap.get(p.indices);
    if (p.attributes) for (const k of Object.keys(p.attributes)) p.attributes[k] = accMap.get(p.attributes[k]);
    for (const t of p.targets || []) for (const k of Object.keys(t)) t[k] = accMap.get(t[k]);
  }
  for (const s of g.skins || []) {
    if (s.inverseBindMatrices != null) s.inverseBindMatrices = accMap.get(s.inverseBindMatrices);
  }
  for (const anim of g.animations || []) {
    for (const samp of anim.samplers || []) {
      if (samp.input != null) samp.input = accMap.get(samp.input);
      if (samp.output != null) samp.output = accMap.get(samp.output);
    }
  }
  g.accessors = newAccs;

  // 2) Collect referenced bufferViews (accessors, sparse, images)
  const usedBVs = new Set();
  for (const a of g.accessors || []) {
    if (a.bufferView != null) usedBVs.add(a.bufferView);
    if (a.sparse?.indices?.bufferView != null) usedBVs.add(a.sparse.indices.bufferView);
    if (a.sparse?.values?.bufferView != null) usedBVs.add(a.sparse.values.bufferView);
  }
  for (const im of g.images || []) {
    if (im.bufferView != null) usedBVs.add(im.bufferView);
  }

  // 3) Copy only referenced bufferViews tightly with 4-byte alignment
  const oldBVs = g.bufferViews || [];
  const bvMap = new Map();
  const newBVs = [];
  const chunks = [];
  let offset = 0;
  for (let i = 0; i < oldBVs.length; i++) {
    if (!usedBVs.has(i)) continue;
    const bv = { ...oldBVs[i] };
    const start = bv.byteOffset || 0;
    const raw = Buffer.from(bin.subarray(start, start + bv.byteLength));
    const pad = (4 - (offset % 4)) % 4;
    if (pad) { chunks.push(Buffer.alloc(pad)); offset += pad; }
    bv.buffer = 0;
    bv.byteOffset = offset;
    bvMap.set(i, newBVs.length);
    newBVs.push(bv);
    chunks.push(raw);
    offset += raw.length;
  }
  const tailPad = (4 - (offset % 4)) % 4;
  if (tailPad) { chunks.push(Buffer.alloc(tailPad)); offset += tailPad; }

  for (const a of g.accessors || []) {
    if (a.bufferView != null) a.bufferView = bvMap.get(a.bufferView);
    if (a.sparse?.indices?.bufferView != null) a.sparse.indices.bufferView = bvMap.get(a.sparse.indices.bufferView);
    if (a.sparse?.values?.bufferView != null) a.sparse.values.bufferView = bvMap.get(a.sparse.values.bufferView);
  }
  for (const im of g.images || []) {
    if (im.bufferView != null) im.bufferView = bvMap.get(im.bufferView);
  }
  g.bufferViews = newBVs;
  g.buffers = [{ byteLength: offset }];

  // 4) Sync extensionsUsed strictly with extensions actually referenced on used materials
  const exts = new Set();
  for (const m of g.materials) {
    if (m.extensions) for (const k of Object.keys(m.extensions)) exts.add(k);
  }
  if (exts.size) g.extensionsUsed = [...exts];
  else delete g.extensionsUsed;

  let jb = Buffer.from(JSON.stringify(g), 'utf8');
  const jPad = (4 - (jb.length % 4)) % 4;
  if (jPad) jb = Buffer.concat([jb, Buffer.alloc(jPad, 0x20)]);
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(28 + jb.length + offset, 8);
  const jh = Buffer.alloc(8); jh.writeUInt32LE(jb.length, 0); jh.writeUInt32LE(0x4e4f534a, 4);
  const bh = Buffer.alloc(8); bh.writeUInt32LE(offset, 0); bh.writeUInt32LE(0x004e4942, 4);

  return {
    output: Buffer.concat([header, jh, jb, bh, ...chunks]),
    stats: {
      bytesBefore: buf.length,
      bytesAfter: 28 + jb.length + offset,
      deadBVsRemoved: oldBVs.length - newBVs.length,
      deadMatsRemoved: oldMats.length - newMats.length,
      extensionsUsed: g.extensionsUsed || [],
    },
  };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  const args = process.argv.slice(2);
  const inPlace = args.includes('--in-place');
  const backupFlag = args.indexOf('--backup');
  const backupDir = backupFlag >= 0 ? args[backupFlag + 1] : null;
  const posArgs = args.filter((a, i) => !a.startsWith('--') && (backupFlag < 0 || i !== backupFlag + 1));

  if (!posArgs.length || (!inPlace && posArgs.length < 2)) {
    console.error('Usage: node kit/tools/compact-glb.mjs <in.glb> <out.glb> | <model.glb> --in-place [--backup <dir>]');
    process.exit(2);
  }
  const src = path.resolve(posArgs[0]);
  const dst = inPlace ? src : path.resolve(posArgs[1]);
  const orig = fs.readFileSync(src);
  if (inPlace && backupDir) {
    fs.mkdirSync(backupDir, { recursive: true });
    const bak = path.join(backupDir, path.basename(src));
    if (!fs.existsSync(bak)) fs.writeFileSync(bak, orig);
  }
  const { output, stats } = compactGlbBuffer(orig);
  fs.writeFileSync(dst, output);
  console.log(
    `Compacted ${path.basename(src)}: ${(stats.bytesBefore / 1e6).toFixed(2)} MB -> ${(stats.bytesAfter / 1e6).toFixed(2)} MB` +
    ` | deadBVsRemoved=${stats.deadBVsRemoved} | deadMatsRemoved=${stats.deadMatsRemoved} | ext=${JSON.stringify(stats.extensionsUsed)}`
  );
}
