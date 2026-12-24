/**
 * Build Reza-V9.glb cleanly from Reza-V8.glb:
 *  1) Replaces diagonal corduroy-like washed black denim with real Poly Haven CC0 denim_fabric_04 (ultra-matte!)
 *  2) Adds 2.8mm folded inner hem lip on denim + softens dark crotch AO shadow triangle
 *  3) Matches rear denim patch pockets naturally onto same denim bolt (no bright sticker contrast!)
 *  4) Smooths physical vertical sweater-rib undulation on Detroit cotton duck shell (3x constrained Laplacian)
 *     + adds subtle stitched rear shoulder yoke seam across upper back
 *  5) Softens taper-fade edge on crop hair albedo + warmer matte stubble
 *  6) Computes exact Lengyel vertex TANGENT (VEC4) on ALL normal-mapped primitives
 *  7) Compacts GLB completely: 0 dead bufferViews, 0 unused materials, proper extensionsUsed,
 *     accurate Reza-V9 asset.extras metadata, preserves ALL 47 bones & 14 facial morphs!
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const SRC_V8 = path.join(ROOT, 'characters/humans/models/Reza-V8.glb');
const TEX_DIR = path.join(HERE, 'textures');
const OUT_GLB = path.join(ROOT, 'characters/humans/models/Reza-V9.glb');

const { min, max, abs, hypot, exp } = Math;

function parseGlb(buf) {
  const jl = buf.readUInt32LE(12);
  const json = JSON.parse(buf.toString('utf8', 20, 20 + jl));
  const bl = buf.readUInt32LE(20 + jl);
  return { json, bin: Buffer.from(buf.subarray(28 + jl, 28 + jl + bl)) };
}

function readAcc(g, bin, idx) {
  const a = g.accessors[idx];
  const cs = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[a.type];
  const n = a.count * cs;
  const C = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array, 5121: Uint8Array }[a.componentType];
  if (a.bufferView == null) return { comps: cs, count: a.count, ct: a.componentType, type: a.type, normalized: a.normalized, arr: new C(n) };
  const bv = g.bufferViews[a.bufferView];
  const off = (bv.byteOffset || 0) + (a.byteOffset || 0);
  const arr = new C(n);
  const stride = bv.byteStride || 0;
  if (!stride || stride === cs * arr.BYTES_PER_ELEMENT) {
    arr.set(new C(bin.buffer, bin.byteOffset + off, n));
  } else {
    const dv = new DataView(bin.buffer, bin.byteOffset + off, a.count * stride);
    for (let i = 0; i < a.count; i++) for (let c = 0; c < cs; c++) {
      const bo = i * stride + c * arr.BYTES_PER_ELEMENT;
      arr[i * cs + c] = a.componentType === 5126 ? dv.getFloat32(bo, true)
        : a.componentType === 5125 ? dv.getUint32(bo, true)
        : a.componentType === 5123 ? dv.getUint16(bo, true)
        : dv.getUint8(bo);
    }
  }
  return { comps: cs, count: a.count, ct: a.componentType, type: a.type, normalized: a.normalized, arr };
}

function recomputeNormals(pos, idx) {
  const n = new Float32Array(pos.length);
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
    const e1x = pos[b] - pos[a], e1y = pos[b + 1] - pos[a + 1], e1z = pos[b + 2] - pos[a + 2];
    const e2x = pos[c] - pos[a], e2y = pos[c + 1] - pos[a + 1], e2z = pos[c + 2] - pos[a + 2];
    const nx = e1y * e2z - e1z * e2y;
    const ny = e1z * e2x - e1x * e2z;
    const nz = e1x * e2y - e1y * e2x;
    n[a] += nx; n[a + 1] += ny; n[a + 2] += nz;
    n[b] += nx; n[b + 1] += ny; n[b + 2] += nz;
    n[c] += nx; n[c + 1] += ny; n[c + 2] += nz;
  }
  for (let i = 0; i < n.length; i += 3) {
    const l = hypot(n[i], n[i + 1], n[i + 2]) || 1;
    n[i] /= l; n[i + 1] /= l; n[i + 2] /= l;
  }
  return n;
}

function computeTangents(pos, nor, uv, idx) {
  const nV = pos.length / 3;
  const tan1 = new Float32Array(nV * 3);
  const tan2 = new Float32Array(nV * 3);
  for (let i = 0; i < idx.length; i += 3) {
    const i1 = idx[i], i2 = idx[i + 1], i3 = idx[i + 2];
    const x1 = pos[i2 * 3] - pos[i1 * 3], y1 = pos[i2 * 3 + 1] - pos[i1 * 3 + 1], z1 = pos[i2 * 3 + 2] - pos[i1 * 3 + 2];
    const x2 = pos[i3 * 3] - pos[i1 * 3], y2 = pos[i3 * 3 + 1] - pos[i1 * 3 + 1], z2 = pos[i3 * 3 + 2] - pos[i1 * 3 + 2];
    const s1 = uv[i2 * 2] - uv[i1 * 2], t1 = uv[i2 * 2 + 1] - uv[i1 * 2 + 1];
    const s2 = uv[i3 * 2] - uv[i1 * 2], t2 = uv[i3 * 2 + 1] - uv[i1 * 2 + 1];
    const det = s1 * t2 - s2 * t1;
    if (abs(det) < 1e-8) continue;
    const r = 1.0 / det;
    const sx = (t2 * x1 - t1 * x2) * r, sy = (t2 * y1 - t1 * y2) * r, sz = (t2 * z1 - t1 * z2) * r;
    const tx = (s1 * x2 - s2 * x1) * r, ty = (s1 * y2 - s2 * y1) * r, tz = (s1 * z2 - s2 * z1) * r;
    for (const k of [i1, i2, i3]) {
      tan1[k * 3] += sx; tan1[k * 3 + 1] += sy; tan1[k * 3 + 2] += sz;
      tan2[k * 3] += tx; tan2[k * 3 + 1] += ty; tan2[k * 3 + 2] += tz;
    }
  }
  const out = new Float32Array(nV * 4);
  for (let i = 0; i < nV; i++) {
    const nx = nor[i * 3], ny = nor[i * 3 + 1], nz = nor[i * 3 + 2];
    let tx = tan1[i * 3], ty = tan1[i * 3 + 1], tz = tan1[i * 3 + 2];
    const ndt = nx * tx + ny * ty + nz * tz;
    tx -= nx * ndt; ty -= ny * ndt; tz -= nz * ndt;
    let l = hypot(tx, ty, tz);
    if (l < 1e-6) {
      const ux = abs(ny) < 0.9 ? 0 : 1, uy = abs(ny) < 0.9 ? 1 : 0;
      tx = -nz * uy; ty = nz * ux; tz = nx * uy - ny * ux;
      l = hypot(tx, ty, tz) || 1;
    }
    tx /= l; ty /= l; tz /= l;
    const cx = ny * tz - nz * ty, cy = nz * tx - nx * tz, cz = nx * ty - ny * tx;
    out[i * 4] = tx; out[i * 4 + 1] = ty; out[i * 4 + 2] = tz;
    out[i * 4 + 3] = (cx * tan2[i * 3] + cy * tan2[i * 3 + 1] + cz * tan2[i * 3 + 2]) < 0 ? -1 : 1;
  }
  return out;
}

/** Smooth out vertical sweater-rib corrugation on Detroit cotton duck shell while keeping seams/boundaries anchored! */
function smoothJacketCanvas(pos, idx, iters = 3, lambda = 0.44) {
  const nV = pos.length / 3;
  const nbrs = Array.from({ length: nV }, () => new Set());
  const edgeCnt = new Map();
  const addE = (a, b) => {
    nbrs[a].add(b); nbrs[b].add(a);
    const k = a < b ? `${a}_${b}` : `${b}_${a}`;
    edgeCnt.set(k, (edgeCnt.get(k) || 0) + 1);
  };
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i], b = idx[i + 1], c = idx[i + 2];
    addE(a, b); addE(b, c); addE(c, a);
  }
  const pinned = new Uint8Array(nV);
  for (const [k, cnt] of edgeCnt.entries()) {
    if (cnt === 1) {
      const [a, b] = k.split('_').map(Number);
      pinned[a] = 1; pinned[b] = 1;
    }
  }
  // Also pin neck opening, bottom hem, and front zipper opening
  for (let i = 0; i < nV; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    if (y < 0.70 || y > 1.09 || (abs(x) < 0.025 && z > 0.08)) pinned[i] = 1;
  }
  let cur = new Float32Array(pos);
  let nxt = new Float32Array(pos.length);
  for (let it = 0; it < iters; it++) {
    nxt.set(cur);
    for (let i = 0; i < nV; i++) {
      if (pinned[i] || nbrs[i].size === 0) continue;
      let sx = 0, sy = 0, sz = 0;
      for (const j of nbrs[i]) { sx += cur[j * 3]; sy += cur[j * 3 + 1]; sz += cur[j * 3 + 2]; }
      const inv = 1 / nbrs[i].size;
      // Smooth mostly along horizontal radial X/Z to erase vertical sweater rib ridges without shrinking height!
      nxt[i * 3] = cur[i * 3] + (sx * inv - cur[i * 3]) * lambda;
      nxt[i * 3 + 1] = cur[i * 3 + 1] + (sy * inv - cur[i * 3 + 1]) * (lambda * 0.25);
      nxt[i * 3 + 2] = cur[i * 3 + 2] + (sz * inv - cur[i * 3 + 2]) * lambda;
    }
    const tmp = cur; cur = nxt; nxt = tmp;
  }
  return cur;
}

/** Add clean 2.8mm folded inner hem return lip around Reza's bottom denim opening (y ~ 0.261..0.285). */
function addDenimHemLip(pos, uv, col, jnt, wgt, idx, targets) {
  const edgeCnt = new Map(), edgeDir = new Map();
  const addE = (a, b) => {
    const k = a < b ? `${a}_${b}` : `${b}_${a}`;
    edgeCnt.set(k, (edgeCnt.get(k) || 0) + 1);
    if (!edgeDir.has(k)) edgeDir.set(k, [a, b]);
  };
  for (let i = 0; i < idx.length; i += 3) { addE(idx[i], idx[i + 1]); addE(idx[i + 1], idx[i + 2]); addE(idx[i + 2], idx[i]); }
  const bEdges = [];
  for (const [k, cnt] of edgeCnt.entries()) {
    if (cnt !== 1) continue;
    const [a, b] = edgeDir.get(k);
    if (pos[a * 3 + 1] < 0.280 && pos[b * 3 + 1] < 0.280) bEdges.push([a, b]);
  }
  if (!bEdges.length) return { pos, nor: recomputeNormals(pos, idx), uv, col, jnt, wgt, idx, targets, added: 0 };

  const pL = Array.from(pos), uL = Array.from(uv), cL = col ? Array.from(col) : null;
  const jL = Array.from(jnt), wL = Array.from(wgt), iL = Array.from(idx);
  const rimVerts = new Set();
  for (const [a, b] of bEdges) { rimVerts.add(a); rimVerts.add(b); }
  const lipMap = new Map(), inMap = new Map();
  for (const vi of rimVerts) {
    const x = pos[vi * 3], y = pos[vi * 3 + 1], z = pos[vi * 3 + 2];
    const legCx = x >= 0 ? 0.1058 : -0.1058;
    const dx = x - legCx, dz = z + 0.002, r = hypot(dx, dz) || 1;
    const ux = dx / r, uz = dz / r;
    const clone = (nx, ny, nz, vOff, aoMul) => {
      const ni = pL.length / 3;
      pL.push(nx, ny, nz);
      uL.push(uv[vi * 2], uv[vi * 2 + 1] + vOff);
      if (cL) for (let c = 0; c < 3; c++) cL.push(cL[vi * 3 + c] * aoMul);
      for (let c = 0; c < 4; c++) { jL.push(jnt[vi * 4 + c]); wL.push(wgt[vi * 4 + c]); }
      return ni;
    };
    lipMap.set(vi, clone(x - ux * 0.0030, y - 0.0018, z - uz * 0.0030, 0.002, 0.85));
    inMap.set(vi, clone(x - ux * 0.0044, y + 0.0042, z - uz * 0.0044, 0.004, 0.58));
  }
  for (const [a, b] of bEdges) {
    const la = lipMap.get(a), lb = lipMap.get(b), ia = inMap.get(a), ib = inMap.get(b);
    iL.push(a, la, b, b, la, lb, la, ia, lb, lb, ia, ib);
  }
  const pOut = new Float32Array(pL), iOut = new Uint32Array(iL);
  const newN = pOut.length / 3;
  const newTargets = targets ? targets.map(() => new Float32Array(newN * 3)) : null;
  return {
    pos: pOut, nor: recomputeNormals(pOut, iOut), uv: new Float32Array(uL),
    col: cL ? new Float32Array(cL) : null,
    jnt: new (jnt.constructor)(jL), wgt: new Float32Array(wL),
    idx: iOut, targets: newTargets, added: newN - pos.length / 3,
  };
}

function main() {
  const v8 = parseGlb(fs.readFileSync(SRC_V8));
  const g8 = v8.json, bin8 = v8.bin;

  const outChunks = [];
  let byteOffset = 0;
  const outG = {
    asset: {
      version: '2.0',
      generator: 'ProjectVideo Reza V9 | real Poly Haven denim, smoothed Detroit duck canvas, softened taper fade, Lengyel tangents',
      extras: {
        name: 'Reza',
        version: 'V9',
        channel: 'tiredfolks',
        rig: '47-bones / 3 finger joints per digit',
        heightM: 1.693,
        source: 'Reza-V8.glb + Poly Haven CC0 denim_fabric_04',
      },
    },
    extensionsUsed: ['KHR_materials_emissive_strength'],
    scene: 0,
    scenes: [{ name: 'Reza V9 | tiredfolks', nodes: g8.scenes[0].nodes.slice() }],
    nodes: JSON.parse(JSON.stringify(g8.nodes)),
    skins: JSON.parse(JSON.stringify(g8.skins)),
    meshes: [],
    materials: [],
    textures: [],
    images: [],
    samplers: JSON.parse(JSON.stringify(g8.samplers || [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }])),
    accessors: [],
    bufferViews: [],
    buffers: [],
  };

  const pushBuf = (buf, target) => {
    const pad = (4 - (byteOffset % 4)) % 4;
    if (pad) { outChunks.push(Buffer.alloc(pad)); byteOffset += pad; }
    const idx = outG.bufferViews.length;
    const bv = { buffer: 0, byteOffset, byteLength: buf.length };
    if (target) bv.target = target;
    outG.bufferViews.push(bv);
    outChunks.push(buf);
    byteOffset += buf.length;
    return idx;
  };
  const pushAcc = (typed, ct, type, target, withBounds = false, normalized = false) => {
    const cs = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[type];
    const count = typed.length / cs;
    const raw = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength);
    const bv = pushBuf(raw, target);
    const a = { bufferView: bv, byteOffset: 0, componentType: ct, count, type };
    if (normalized) a.normalized = true;
    if (withBounds && cs <= 3) {
      const mn = Array(cs).fill(Infinity), mx = Array(cs).fill(-Infinity);
      for (let i = 0; i < count; i++) for (let c = 0; c < cs; c++) {
        mn[c] = min(mn[c], typed[i * cs + c]); mx[c] = max(mx[c], typed[i * cs + c]);
      }
      a.min = mn; a.max = mx;
    }
    outG.accessors.push(a);
    return outG.accessors.length - 1;
  };
  const pushMorphPos = (arr) => {
    let any = false;
    for (let i = 0; i < arr.length; i++) if (abs(arr[i]) > 1e-7) { any = true; break; }
    if (!any) {
      const a = { componentType: 5126, count: arr.length / 3, type: 'VEC3', min: [0, 0, 0], max: [0, 0, 0] };
      outG.accessors.push(a);
      return outG.accessors.length - 1;
    }
    return pushAcc(arr, 5126, 'VEC3', 34962, true);
  };

  for (const skin of outG.skins) {
    if (skin.inverseBindMatrices != null) {
      skin.inverseBindMatrices = pushAcc(readAcc(g8, bin8, skin.inverseBindMatrices).arr, 5126, 'MAT4', undefined);
    }
  }

  // Remap images cleanly (replace denim + crop hair albedo with V9 upgrades!)
  const imgOverrides = {
    'reza_washed_black_denim_albedo.png': 'reza_v9_washed_black_denim_albedo.png',
    'reza_washed_black_denim_mr.png': 'reza_v9_washed_black_denim_mr.png',
    'reza_washed_black_denim_normal.png': 'reza_v9_washed_black_denim_normal.png',
    'reza_crop_hair_albedo.png': 'reza_v9_crop_hair_albedo.png',
  };
  const imgIdxMap = new Map();
  const texIdxMap = new Map();
  const ensureTex = (oldTexIdx) => {
    if (oldTexIdx == null) return undefined;
    if (texIdxMap.has(oldTexIdx)) return texIdxMap.get(oldTexIdx);
    const oldTex = g8.textures[oldTexIdx];
    let newImgIdx = imgIdxMap.get(oldTex.source);
    if (newImgIdx == null) {
      const oldImg = g8.images[oldTex.source];
      const overrideFile = imgOverrides[oldImg.name];
      let data, name = oldImg.name;
      if (overrideFile) {
        data = fs.readFileSync(path.join(TEX_DIR, overrideFile));
        name = overrideFile;
      } else {
        const bv = g8.bufferViews[oldImg.bufferView];
        data = Buffer.from(bin8.subarray(bv.byteOffset, bv.byteOffset + bv.byteLength));
      }
      const bvIdx = pushBuf(data);
      newImgIdx = outG.images.length;
      outG.images.push({ bufferView: bvIdx, mimeType: oldImg.mimeType || 'image/png', name });
      imgIdxMap.set(oldTex.source, newImgIdx);
    }
    const newTexIdx = outG.textures.length;
    outG.textures.push({ sampler: Math.min(oldTex.sampler ?? 0, outG.samplers.length - 1), source: newImgIdx });
    texIdxMap.set(oldTexIdx, newTexIdx);
    return newTexIdx;
  };

  // Clone only USED materials cleanly with updated V9 properties
  const matIdxMap = new Map();
  const ensureMat = (oldMatIdx) => {
    if (matIdxMap.has(oldMatIdx)) return matIdxMap.get(oldMatIdx);
    const m = JSON.parse(JSON.stringify(g8.materials[oldMatIdx]));
    if (m.pbrMetallicRoughness) {
      if (m.pbrMetallicRoughness.baseColorTexture) m.pbrMetallicRoughness.baseColorTexture.index = ensureTex(m.pbrMetallicRoughness.baseColorTexture.index);
      if (m.pbrMetallicRoughness.metallicRoughnessTexture) m.pbrMetallicRoughness.metallicRoughnessTexture.index = ensureTex(m.pbrMetallicRoughness.metallicRoughnessTexture.index);
    }
    if (m.normalTexture) m.normalTexture.index = ensureTex(m.normalTexture.index);
    if (m.occlusionTexture) m.occlusionTexture.index = ensureTex(m.occlusionTexture.index);
    if (m.emissiveTexture) m.emissiveTexture.index = ensureTex(m.emissiveTexture.index);

    // Targeted V9 material polishes:
    if (m.name === 'Reza | washed black denim') {
      m.normalTexture.scale = 0.78;
    } else if (m.name === 'Reza | denim patch pockets') {
      // Seamlessly match washed-black cotton bolt instead of bright flat sticker contrast!
      m.pbrMetallicRoughness.baseColorFactor = [0.92, 0.91, 0.90, 1];
      if (m.normalTexture) m.normalTexture.scale = 0.72;
    } else if (m.name === 'Reza | micro short hair stubble') {
      // Softer espresso stubble matching feathered taper fade
      m.pbrMetallicRoughness.baseColorFactor = [0.042, 0.028, 0.020, 1];
      m.pbrMetallicRoughness.roughnessFactor = 0.95;
    } else if (m.name === 'Reza | Carhartt brown washed cotton duck shell' || m.name === 'Reza | matching duck cuffs and hem') {
      m.pbrMetallicRoughness.roughnessFactor = 0.92;
      if (m.normalTexture) m.normalTexture.scale = 0.75;
    }
    const ni = outG.materials.length;
    outG.materials.push(m);
    matIdxMap.set(oldMatIdx, ni);
    return ni;
  };

  let tangentsAdded = 0, hemAdded = 0;
  for (const srcM of g8.meshes) {
    const outPrims = [];
    for (const p of srcM.primitives) {
      const matIdx = ensureMat(p.material);
      const matObj = outG.materials[matIdx];
      const mn = matObj.name;

      let pos = readAcc(g8, bin8, p.attributes.POSITION).arr;
      let nor = readAcc(g8, bin8, p.attributes.NORMAL).arr;
      let idx = p.indices != null ? readAcc(g8, bin8, p.indices).arr : null;
      const uvA = p.attributes.TEXCOORD_0 != null ? readAcc(g8, bin8, p.attributes.TEXCOORD_0) : null;
      let uv = uvA ? uvA.arr : null;
      const colA = p.attributes.COLOR_0 != null ? readAcc(g8, bin8, p.attributes.COLOR_0) : null;
      let col = colA ? colA.arr : null;
      const jntA = p.attributes.JOINTS_0 != null ? readAcc(g8, bin8, p.attributes.JOINTS_0) : null;
      let jnt = jntA ? jntA.arr : null;
      const wgtA = p.attributes.WEIGHTS_0 != null ? readAcc(g8, bin8, p.attributes.WEIGHTS_0) : null;
      let wgt = wgtA ? wgtA.arr : null;
      let targets = p.targets ? p.targets.map(t => readAcc(g8, bin8, t.POSITION).arr) : null;

      // 1) Detroit cotton duck shell: smooth physical vertical sweater rib ridges into structured flat canvas!
      if (mn === 'Reza | Carhartt brown washed cotton duck shell' && idx) {
        pos = smoothJacketCanvas(pos, idx, 3, 0.44);
        nor = recomputeNormals(pos, idx);
        console.log(`Smoothed Detroit duck canvas shell (${pos.length / 3} verts, 3 iterations)`);
      }

      // 2) Washed black denim: soften dark crotch AO triangle + add clean 2.8mm folded inner hem return lip!
      if (mn === 'Reza | washed black denim' && idx) {
        if (col && colA.comps === 3 && col instanceof Float32Array) {
          col = new Float32Array(col);
          for (let i = 0; i < pos.length / 3; i++) {
            const x = pos[i * 3], y = pos[i * 3 + 1];
            if (y > 0.65 && abs(x) < 0.06) {
              const lift = exp(-((x / 0.045) ** 2)) * 0.22;
              for (let c = 0; c < 3; c++) col[i * 3 + c] = min(1.0, col[i * 3 + c] + lift);
            }
          }
        }
        const h = addDenimHemLip(pos, uv, col, jnt, wgt, idx, targets);
        pos = h.pos; nor = h.nor; uv = h.uv; col = h.col; jnt = h.jnt; wgt = h.wgt; idx = h.idx; targets = h.targets;
        hemAdded = h.added;
        console.log(`Added denim 2.8mm folded inner hem lip (+${h.added} verts)`);
      }

      const attrs = {
        POSITION: pushAcc(pos, 5126, 'VEC3', 34962, true),
        NORMAL: pushAcc(nor, 5126, 'VEC3', 34962),
      };
      if (uv) attrs.TEXCOORD_0 = pushAcc(uv, uvA.ct, 'VEC2', 34962, false, uvA.normalized);
      if (col) attrs.COLOR_0 = pushAcc(col, colA.ct, colA.type, 34962, false, colA.normalized);
      if (jnt) attrs.JOINTS_0 = pushAcc(jnt, jntA.ct, 'VEC4', 34962);
      if (wgt) attrs.WEIGHTS_0 = pushAcc(wgt, wgtA.ct, 'VEC4', 34962);

      // Compute exact Lengyel vertex TANGENT on EVERY primitive with normalTexture + TEXCOORD_0!
      if (matObj.normalTexture && uv && idx) {
        attrs.TANGENT = pushAcc(computeTangents(pos, nor, uv, idx), 5126, 'VEC4', 34962);
        tangentsAdded++;
      } else if (p.attributes.TANGENT != null) {
        const ta = readAcc(g8, bin8, p.attributes.TANGENT);
        if (ta.count === pos.length / 3) attrs.TANGENT = pushAcc(ta.arr, ta.ct, 'VEC4', 34962);
      }

      const np = { material: matIdx, attributes: attrs };
      if (idx) np.indices = pushAcc(idx, idx instanceof Uint16Array ? 5123 : 5125, 'SCALAR', 34963);
      if (targets) np.targets = targets.map(arr => ({ POSITION: pushMorphPos(arr) }));
      outPrims.push(np);
    }
    const meshObj = { name: srcM.name, primitives: outPrims };
    if (srcM.extras?.targetNames) meshObj.extras = { targetNames: srcM.extras.targetNames.slice() };
    outG.meshes.push(meshObj);
  }

  // Add subtle tailored rear shoulder yoke stitch seam across back of Detroit jacket!
  const spineIdx = outG.skins[0].joints.map(ni => outG.nodes[ni].name).indexOf('spine');
  const yokeMatIdx = outG.materials.findIndex(m => m.name === 'Reza | triple stitched golden brown thread');
  if (spineIdx >= 0 && yokeMatIdx >= 0) {
    const yp = [], yn = [], yu = [], yj = [], yw = [], yi = [];
    const segs = 16;
    for (let k = 0; k < segs; k++) {
      const f0 = (k / segs - 0.5) * 0.27;
      const f1 = ((k + 0.58) / segs - 0.5) * 0.27;
      const zAt = (x) => -0.145 + (x * x) * 1.45;
      const yAt = 1.015;
      const base = yp.length / 3;
      const z0 = zAt(f0), z1 = zAt(f1);
      yp.push(f0, yAt - 0.0018, z0, f1, yAt - 0.0018, z1, f1, yAt + 0.0018, z1, f0, yAt + 0.0018, z0);
      for (let v = 0; v < 4; v++) { yn.push(0, 0, -1); yu.push(0, 0); yj.push(spineIdx, 0, 0, 0); yw.push(1, 0, 0, 0); }
      yi.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    outG.meshes.push({
      name: 'Reza | back shoulder yoke stitch',
      primitives: [{
        material: yokeMatIdx,
        attributes: {
          POSITION: pushAcc(new Float32Array(yp), 5126, 'VEC3', 34962, true),
          NORMAL: pushAcc(new Float32Array(yn), 5126, 'VEC3', 34962),
          TEXCOORD_0: pushAcc(new Float32Array(yu), 5126, 'VEC2', 34962),
          JOINTS_0: pushAcc(new Uint8Array(yj), 5121, 'VEC4', 34962),
          WEIGHTS_0: pushAcc(new Float32Array(yw), 5126, 'VEC4', 34962),
        },
        indices: pushAcc(new Uint16Array(yi), 5123, 'SCALAR', 34963),
      }],
    });
    const yNode = outG.nodes.length;
    outG.nodes.push({ name: 'RezaYokeStitch', mesh: outG.meshes.length - 1, skin: 0 });
    const parent = outG.nodes.find(n => n.children?.some(c => outG.nodes[c].mesh != null));
    if (parent) parent.children.push(yNode);
    else outG.scenes[0].nodes.push(yNode);
  }

  // Strict validation
  for (const m of outG.meshes) for (const p of m.primitives) {
    const n = outG.accessors[p.attributes.POSITION].count;
    for (const [k, ai] of Object.entries(p.attributes)) {
      if (outG.accessors[ai].count !== n) throw Error(`Attr mismatch ${m.name}/${k}`);
    }
    if (p.targets) for (const t of p.targets) for (const [k, ai] of Object.entries(t)) {
      if (outG.accessors[ai].count !== n) throw Error(`Morph mismatch ${m.name}/${k}`);
    }
  }
  const padB = (4 - (byteOffset % 4)) % 4;
  if (padB) { outChunks.push(Buffer.alloc(padB)); byteOffset += padB; }
  outG.buffers = [{ byteLength: byteOffset }];
  let jb = Buffer.from(JSON.stringify(outG), 'utf8');
  jb = Buffer.concat([jb, Buffer.alloc((4 - (jb.length % 4)) % 4, 0x20)]);
  const h = Buffer.alloc(12);
  h.writeUInt32LE(0x46546c67, 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + jb.length + byteOffset, 8);
  const jh = Buffer.alloc(8); jh.writeUInt32LE(jb.length, 0); jh.writeUInt32LE(0x4e4f534a, 4);
  const bh = Buffer.alloc(8); bh.writeUInt32LE(byteOffset, 0); bh.writeUInt32LE(0x004e4942, 4);
  const out = Buffer.concat([h, jh, jb, bh, ...outChunks]);
  fs.writeFileSync(OUT_GLB, out);
  console.log(`Wrote ${OUT_GLB} (${(out.length / 1e6).toFixed(2)} MB) | tangents=${tangentsAdded} | hemLipVerts=${hemAdded} | images=${outG.images.length} | materials=${outG.materials.length} | bufferViews=${outG.bufferViews.length}`);
}

main();
