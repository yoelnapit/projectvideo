import fs from 'node:fs';
import path from 'node:path';
import { compactGlbBuffer } from '../../../kit/tools/compact-glb.mjs';

const ROOT = path.resolve('.');
const REZA_PATH = path.join(ROOT, 'characters/humans/models/Reza-V9.glb');
const CURLS_PATH = path.join(ROOT, 'characters/humans/Reza-V9/CurlsOpt.glb');
const BACKUP_DIR = path.join(ROOT, '.cache/model-backups');
const BACKUP_PATH = path.join(BACKUP_DIR, 'Reza-V9-pre-curls.glb');

function readGlb(filePath) {
  const buf = fs.readFileSync(filePath);
  const jl = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + jl).toString('utf8'));
  const bl = buf.readUInt32LE(20 + jl);
  const bin = buf.subarray(28 + jl, 28 + jl + bl);
  return { buf, json, bin };
}

function getAccSlice(glb, idx) {
  const a = glb.json.accessors[idx];
  const bv = glb.json.bufferViews[a.bufferView];
  const start = (bv.byteOffset || 0) + (a.byteOffset || 0);
  const compCount = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
  const byteSize = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }[a.componentType];
  const len = a.count * compCount * byteSize;
  return Buffer.from(glb.bin.subarray(start, start + len));
}

function computeLengyelTangents(posBuf, nrmBuf, uvBuf, idxBuf, vertCount) {
  const pos = new Float32Array(posBuf.buffer, posBuf.byteOffset, vertCount * 3);
  const nrm = new Float32Array(nrmBuf.buffer, nrmBuf.byteOffset, vertCount * 3);
  const uv = new Float32Array(uvBuf.buffer, uvBuf.byteOffset, vertCount * 2);
  const idx = new Uint32Array(idxBuf.buffer, idxBuf.byteOffset, idxBuf.length / 4);

  const tan1 = new Float64Array(vertCount * 3);
  const tan2 = new Float64Array(vertCount * 3);

  for (let i = 0; i < idx.length; i += 3) {
    const i1 = idx[i], i2 = idx[i + 1], i3 = idx[i + 2];
    const x1 = pos[i2 * 3] - pos[i1 * 3];
    const x2 = pos[i3 * 3] - pos[i1 * 3];
    const y1 = pos[i2 * 3 + 1] - pos[i1 * 3 + 1];
    const y2 = pos[i3 * 3 + 1] - pos[i1 * 3 + 1];
    const z1 = pos[i2 * 3 + 2] - pos[i1 * 3 + 2];
    const z2 = pos[i3 * 3 + 2] - pos[i1 * 3 + 2];

    const s1 = uv[i2 * 2] - uv[i1 * 2];
    const s2 = uv[i3 * 2] - uv[i1 * 2];
    const t1 = uv[i2 * 2 + 1] - uv[i1 * 2 + 1];
    const t2 = uv[i3 * 2 + 1] - uv[i1 * 2 + 1];

    const denom = s1 * t2 - s2 * t1;
    if (Math.abs(denom) < 1e-12) continue;
    const r = 1.0 / denom;

    const sx = (t2 * x1 - t1 * x2) * r;
    const sy = (t2 * y1 - t1 * y2) * r;
    const sz = (t2 * z1 - t1 * z2) * r;

    const tx = (s1 * x2 - s2 * x1) * r;
    const ty = (s1 * y2 - s2 * y1) * r;
    const tz = (s1 * z2 - s2 * z1) * r;

    for (const k of [i1, i2, i3]) {
      tan1[k * 3] += sx; tan1[k * 3 + 1] += sy; tan1[k * 3 + 2] += sz;
      tan2[k * 3] += tx; tan2[k * 3 + 1] += ty; tan2[k * 3 + 2] += tz;
    }
  }

  const out = new Float32Array(vertCount * 4);
  for (let i = 0; i < vertCount; i++) {
    const nx = nrm[i * 3], ny = nrm[i * 3 + 1], nz = nrm[i * 3 + 2];
    const t1x = tan1[i * 3], t1y = tan1[i * 3 + 1], t1z = tan1[i * 3 + 2];
    const dot = nx * t1x + ny * t1y + nz * t1z;
    let tx = t1x - nx * dot;
    let ty = t1y - ny * dot;
    let tz = t1z - nz * dot;
    let len = Math.hypot(tx, ty, tz);
    if (len < 1e-8) {
      // Orthogonal fallback when UV triangle is degenerate
      if (Math.abs(nx) < 0.9) { tx = 0; ty = -nz; tz = ny; }
      else { tx = -nz; ty = 0; tz = nx; }
      len = Math.hypot(tx, ty, tz) || 1;
    }
    tx /= len; ty /= len; tz /= len;
    // Handedness: dot(cross(n, t1), t2) < 0 ? -1 : 1
    const cx = ny * t1z - nz * t1y;
    const cy = nz * t1x - nx * t1z;
    const cz = nx * t1y - ny * t1x;
    const t2x = tan2[i * 3], t2y = tan2[i * 3 + 1], t2z = tan2[i * 3 + 2];
    const w = (cx * t2x + cy * t2y + cz * t2z) < 0 ? -1.0 : 1.0;

    out[i * 4] = tx;
    out[i * 4 + 1] = ty;
    out[i * 4 + 2] = tz;
    out[i * 4 + 3] = w;
  }
  return Buffer.from(out.buffer);
}

function minMaxVec3(buf, count) {
  const f = new Float32Array(buf.buffer, buf.byteOffset, count * 3);
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < count; i++) {
    for (let c = 0; c < 3; c++) {
      const v = f[i * 3 + c];
      if (v < min[c]) min[c] = v;
      if (v > max[c]) max[c] = v;
    }
  }
  return { min, max };
}

// 1) Backup original Reza-V9.glb
fs.mkdirSync(BACKUP_DIR, { recursive: true });
if (!fs.existsSync(BACKUP_PATH)) {
  fs.copyFileSync(REZA_PATH, BACKUP_PATH);
  console.log(`Backed up Reza-V9.glb -> ${BACKUP_PATH}`);
}

const reza = readGlb(REZA_PATH);
const curls = readGlb(CURLS_PATH);
const g = reza.json;

// Locate curl clumps primitive
const mesh = g.meshes.find((m) => /curl/i.test(m.name));
const prim = mesh?.primitives.find((p) => /curl clumps/i.test(g.materials[p.material]?.name || ''));
if (!prim) throw new Error('Could not find Reza | dense sculpted curl clumps primitive');

// Verify original joints used on curl clumps
const origJoints = new Uint8Array(getAccSlice(reza, prim.attributes.JOINTS_0));
const origWeights = new Uint8Array(getAccSlice(reza, prim.attributes.WEIGHTS_0));
const headJointIdx = g.skins[0].joints.findIndex((ni) => g.nodes[ni]?.name === 'head');
if (headJointIdx < 0) throw new Error('head joint not found in skin[0]');

const usedJoints = new Set();
for (let i = 0; i < origJoints.length; i++) if (origWeights[i] > 0) usedJoints.add(origJoints[i]);
console.log(`Verified original curl clumps joints: [${[...usedJoints]}] (head=${headJointIdx})`);
if (usedJoints.size !== 1 || !usedJoints.has(headJointIdx)) {
  throw new Error(`Unexpected joints on curl clumps: ${[...usedJoints]}`);
}

// Extract CurlsOpt buffers
const cPrim = curls.json.meshes[0].primitives[0];
const vertCount = curls.json.accessors[cPrim.attributes.POSITION].count;
const idxCount = curls.json.accessors[cPrim.indices].count;
const posBuf = getAccSlice(curls, cPrim.attributes.POSITION);
const nrmBuf = getAccSlice(curls, cPrim.attributes.NORMAL);
const uvBuf = getAccSlice(curls, cPrim.attributes.TEXCOORD_0);
const idxBuf = getAccSlice(curls, cPrim.indices);

// Build JOINTS_0 / WEIGHTS_0 (100% head)
const jointsBuf = Buffer.alloc(vertCount * 4);
const weightsBuf = Buffer.alloc(vertCount * 4);
for (let i = 0; i < vertCount; i++) {
  jointsBuf[i * 4] = headJointIdx;
  weightsBuf[i * 4] = 255;
}

// Compute Lengyel TANGENT
const tanBuf = computeLengyelTangents(posBuf, nrmBuf, uvBuf, idxBuf, vertCount);
const { min, max } = minMaxVec3(posBuf, vertCount);

// Append new chunks to binary buffer
const extraChunks = [];
let offset = reza.bin.length;
function appendBufferView(rawBuf, target) {
  const pad = (4 - (offset % 4)) % 4;
  if (pad) { extraChunks.push(Buffer.alloc(pad)); offset += pad; }
  const bvIndex = g.bufferViews.length;
  g.bufferViews.push({
    buffer: 0,
    byteOffset: offset,
    byteLength: rawBuf.length,
    ...(target ? { target } : {}),
  });
  extraChunks.push(rawBuf);
  offset += rawBuf.length;
  return bvIndex;
}
function addAccessor(bvIndex, componentType, count, type, extra = {}) {
  const idx = g.accessors.length;
  g.accessors.push({ bufferView: bvIndex, componentType, count, type, ...extra });
  return idx;
}

const posAcc = addAccessor(appendBufferView(posBuf, 34962), 5126, vertCount, 'VEC3', { min, max });
const nrmAcc = addAccessor(appendBufferView(nrmBuf, 34962), 5126, vertCount, 'VEC3');
const uvAcc = addAccessor(appendBufferView(uvBuf, 34962), 5126, vertCount, 'VEC2');
const jAcc = addAccessor(appendBufferView(jointsBuf, 34962), 5121, vertCount, 'VEC4');
const wAcc = addAccessor(appendBufferView(weightsBuf, 34962), 5121, vertCount, 'VEC4', { normalized: true });
const tAcc = addAccessor(appendBufferView(tanBuf, 34962), 5126, vertCount, 'VEC4');
const idxAcc = addAccessor(appendBufferView(idxBuf, 34963), 5125, idxCount, 'SCALAR');

const origVerts = g.accessors[prim.attributes.POSITION].count;
const origTris = g.accessors[prim.indices].count / 3;
prim.attributes = {
  POSITION: posAcc,
  NORMAL: nrmAcc,
  TEXCOORD_0: uvAcc,
  JOINTS_0: jAcc,
  WEIGHTS_0: wAcc,
  TANGENT: tAcc,
};
prim.indices = idxAcc;

// Build intermediate GLB buffer, then compact to drop orphaned original curl bufferViews
const newBin = Buffer.concat([reza.bin, ...extraChunks]);
g.buffers = [{ byteLength: newBin.length }];
let jb = Buffer.from(JSON.stringify(g), 'utf8');
const jPad = (4 - (jb.length % 4)) % 4;
if (jPad) jb = Buffer.concat([jb, Buffer.alloc(jPad, 0x20)]);
const header = Buffer.alloc(12);
header.writeUInt32LE(0x46546c67, 0);
header.writeUInt32LE(2, 4);
header.writeUInt32LE(28 + jb.length + newBin.length, 8);
const jh = Buffer.alloc(8); jh.writeUInt32LE(jb.length, 0); jh.writeUInt32LE(0x4e4f534a, 4);
const bh = Buffer.alloc(8); bh.writeUInt32LE(newBin.length, 0); bh.writeUInt32LE(0x004e4942, 4);

const rawOut = Buffer.concat([header, jh, jb, bh, newBin]);
const { output, stats } = compactGlbBuffer(rawOut);
fs.writeFileSync(REZA_PATH, output);

console.log(
  `Swapped curls: ${origVerts} verts / ${origTris} tris -> ${vertCount} verts / ${idxCount / 3} tris` +
  `\nGLB size: ${(reza.buf.length / 1e6).toFixed(2)} MB -> ${(output.length / 1e6).toFixed(2)} MB` +
  ` | deadBVsRemoved=${stats.deadBVsRemoved} | deadMatsRemoved=${stats.deadMatsRemoved} | ext=${JSON.stringify(stats.extensionsUsed)}`
);
