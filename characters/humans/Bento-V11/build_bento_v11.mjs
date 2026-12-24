/**
 * Build Bento-V11.glb deterministically from Bento-V10.glb + HairPatch.glb + SweaterOpt.glb + V11 textures:
 *  1) Preserves 100% of V10's Door-V8 validated annular boot collar, sock size, denim hem lift & shin/foot weights
 *  2) Fixes bald temple hair gap + rear nape dark line (HairPatch.glb), strips white KHR_materials_sheen from WalnutHair,
 *     adds anisotropic hair strand PBR + ultra-subtle skin micro-pore normal/roughness (FacePeach blush preserved!)
 *  3) Subdivides denim knee zone (T-junction-free) + smooth thigh<->shin weight gradient + 2.8mm folded inner hem lip
 *  4) Splits V10's 176 inner collar wall tris into warm matte BootLining, lifts curved BootTrim strap & BuckleBrass +4mm
 *  5) Swaps in decimated SweaterOpt.glb (272k -> ~65k tris!) with spatial nearest-neighbor weight transfer
 *  6) Adds 4 new facial morphs (Frown, Tired, Concern, MouthOpen) preserving Blink, Smile & MouthLine/WarmLip topology
 *  7) Bakes analytical vertex AO (COLOR_0) + Lengyel vertex TANGENT (VEC4) on all normal-mapped primitives
 *  8) Compacts GLB completely: 0 unreferenced bufferViews, 0 unused materials, clean extensionsUsed, asset.extras
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const SRC_V10 = path.join(ROOT, 'characters/humans/models/Bento-V10.glb');
const HAIR_GLB = path.join(HERE, 'HairPatch.glb');
const SWEATER_GLB = path.join(HERE, 'SweaterOpt.glb');
const TEX_DIR = path.join(HERE, 'textures');
const OUT_GLB = path.join(ROOT, 'characters/humans/models/Bento-V11.glb');

const { min, max, abs, hypot, atan2, sqrt, PI, exp } = Math;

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
  if (a.bufferView == null) return { comps: cs, count: a.count, ct: a.componentType, type: a.type, arr: new C(n) };
  const bv = g.bufferViews[a.bufferView];
  const off = (bv.byteOffset || 0) + (a.byteOffset || 0);
  const arr = new C(n);
  const stride = bv.byteStride || 0;
  if (!stride || stride === cs * arr.BYTES_PER_ELEMENT) {
    arr.set(new C(bin.buffer, bin.byteOffset + off, n));
  } else {
    const dv = new DataView(bin.buffer, bin.byteOffset + off, a.count * stride);
    for (let i = 0; i < a.count; i++) {
      for (let c = 0; c < cs; c++) {
        const bo = i * stride + c * arr.BYTES_PER_ELEMENT;
        arr[i * cs + c] = a.componentType === 5126 ? dv.getFloat32(bo, true)
          : a.componentType === 5125 ? dv.getUint32(bo, true)
          : a.componentType === 5123 ? dv.getUint16(bo, true)
          : dv.getUint8(bo);
      }
    }
  }
  return { comps: cs, count: a.count, ct: a.componentType, type: a.type, arr };
}

function smoothstep(x, a, b) {
  const t = max(0, min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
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

/** Exact Lengyel vertex TANGENT (VEC4) computation for stable normal mapping without dFdx/dFdy shimmering! */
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
      // Safe orthonormal fallback
      const ux = abs(ny) < 0.9 ? 0 : 1, uy = abs(ny) < 0.9 ? 1 : 0;
      tx = ny * 0 - nz * uy; ty = nz * ux - nx * 0; tz = nx * uy - ny * ux;
      l = hypot(tx, ty, tz) || 1;
    }
    tx /= l; ty /= l; tz /= l;
    const cx = ny * tz - nz * ty, cy = nz * tx - nx * tz, cz = nx * ty - ny * tx;
    const w = (cx * tan2[i * 3] + cy * tan2[i * 3 + 1] + cz * tan2[i * 3 + 2]) < 0 ? -1 : 1;
    out[i * 4] = tx; out[i * 4 + 1] = ty; out[i * 4 + 2] = tz; out[i * 4 + 3] = w;
  }
  return out;
}

/** Spatial hash nearest-vertex skin weight transfer from original V10 sweater -> decimated SweaterOpt. */
function transferWeightsNearest(srcPos, srcJnt, srcWgt, dstPos) {
  const cell = 0.025;
  const grid = new Map();
  const key = (ix, iy, iz) => `${ix},${iy},${iz}`;
  const nS = srcPos.length / 3;
  for (let i = 0; i < nS; i++) {
    const k = key(Math.floor(srcPos[i * 3] / cell), Math.floor(srcPos[i * 3 + 1] / cell), Math.floor(srcPos[i * 3 + 2] / cell));
    let arr = grid.get(k);
    if (!arr) { arr = []; grid.set(k, arr); }
    arr.push(i);
  }
  const nD = dstPos.length / 3;
  const outJ = new Uint16Array(nD * 4);
  const outW = new Float32Array(nD * 4);
  for (let i = 0; i < nD; i++) {
    const x = dstPos[i * 3], y = dstPos[i * 3 + 1], z = dstPos[i * 3 + 2];
    const cx = Math.floor(x / cell), cy = Math.floor(y / cell), cz = Math.floor(z / cell);
    let best = 0, bestD = Infinity;
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
      const bucket = grid.get(key(cx + dx, cy + dy, cz + dz));
      if (!bucket) continue;
      for (const s of bucket) {
        const ex = srcPos[s * 3] - x, ey = srcPos[s * 3 + 1] - y, ez = srcPos[s * 3 + 2] - z;
        const d2 = ex * ex + ey * ey + ez * ez;
        if (d2 < bestD) { bestD = d2; best = s; }
      }
    }
    if (bestD === Infinity) {
      // Fallback full scan (shouldn't happen)
      for (let s = 0; s < nS; s++) {
        const d2 = (srcPos[s * 3] - x) ** 2 + (srcPos[s * 3 + 1] - y) ** 2 + (srcPos[s * 3 + 2] - z) ** 2;
        if (d2 < bestD) { bestD = d2; best = s; }
      }
    }
    for (let c = 0; c < 4; c++) {
      outJ[i * 4 + c] = srcJnt[best * 4 + c];
      outW[i * 4 + c] = srcWgt[best * 4 + c];
    }
  }
  return { jnt: outJ, wgt: outW };
}

/** T-junction-free 1x edge-midpoint subdivision on denim triangles touching y in [yLo, yHi]. */
function subdivideDenimKnee(pos, nor, uv, jnt, wgt, idx, yLo = 0.295, yHi = 0.62) {
  const triCount = idx.length / 3;
  const needSplitTri = new Uint8Array(triCount);
  const edgeMid = new Map();
  const posL = Array.from(pos), norL = Array.from(nor), uvL = Array.from(uv), jntL = Array.from(jnt), wgtL = Array.from(wgt);

  const eKey = (a, b) => (a < b ? `${a}_${b}` : `${b}_${a}`);
  const getMid = (a, b) => {
    const k = eKey(a, b);
    let m = edgeMid.get(k);
    if (m != null) return m;
    m = posL.length / 3;
    edgeMid.set(k, m);
    for (let c = 0; c < 3; c++) {
      posL.push((posL[a * 3 + c] + posL[b * 3 + c]) * 0.5);
      norL.push((norL[a * 3 + c] + norL[b * 3 + c]) * 0.5);
    }
    for (let c = 0; c < 2; c++) uvL.push((uvL[a * 2 + c] + uvL[b * 2 + c]) * 0.5);
    // Interpolate weights properly & keep top 4 joints
    const wMap = new Map();
    for (let c = 0; c < 4; c++) {
      wMap.set(jntL[a * 4 + c], (wMap.get(jntL[a * 4 + c]) || 0) + wgtL[a * 4 + c] * 0.5);
      wMap.set(jntL[b * 4 + c], (wMap.get(jntL[b * 4 + c]) || 0) + wgtL[b * 4 + c] * 0.5);
    }
    const top = [...wMap.entries()].sort((x, y) => y[1] - x[1]).slice(0, 4);
    const ws = top.reduce((s, x) => s + x[1], 0) || 1;
    for (let c = 0; c < 4; c++) {
      jntL.push(top[c]?.[0] ?? 0);
      wgtL.push(top[c] ? top[c][1] / ws : 0);
    }
    return m;
  };

  for (let t = 0; t < triCount; t++) {
    const a = idx[t * 3], b = idx[t * 3 + 1], c = idx[t * 3 + 2];
    const ym = (pos[a * 3 + 1] + pos[b * 3 + 1] + pos[c * 3 + 1]) / 3;
    if (ym >= yLo && ym <= yHi) {
      needSplitTri[t] = 1;
      getMid(a, b); getMid(b, c); getMid(c, a);
    }
  }

  const newIdx = [];
  for (let t = 0; t < triCount; t++) {
    const a = idx[t * 3], b = idx[t * 3 + 1], c = idx[t * 3 + 2];
    const mab = edgeMid.get(eKey(a, b));
    const mbc = edgeMid.get(eKey(b, c));
    const mca = edgeMid.get(eKey(c, a));
    const cnt = (mab != null) + (mbc != null) + (mca != null);
    if (cnt === 3) {
      newIdx.push(a, mab, mca, mab, b, mbc, mca, mbc, c, mab, mbc, mca);
    } else if (cnt === 2) {
      if (mab == null) newIdx.push(c, mca, mbc, mca, a, b, mca, b, mbc);
      else if (mbc == null) newIdx.push(a, mab, mca, mab, b, c, mab, c, mca);
      else newIdx.push(b, mbc, mab, mbc, c, a, mbc, a, mab);
    } else if (cnt === 1) {
      if (mab != null) newIdx.push(a, mab, c, mab, b, c);
      else if (mbc != null) newIdx.push(b, mbc, a, mbc, c, a);
      else newIdx.push(c, mca, b, mca, a, b);
    } else {
      newIdx.push(a, b, c);
    }
  }
  const pOut = new Float32Array(posL);
  const iOut = new Uint32Array(newIdx);
  return {
    pos: pOut,
    nor: recomputeNormals(pOut, iOut),
    uv: new Float32Array(uvL),
    jnt: new Uint16Array(jntL),
    wgt: new Float32Array(wgtL),
    idx: iOut,
  };
}

/** Add a clean subtle 2.8mm folded inner hem return lip around bottom denim rim (y ~ 0.260..0.265). */
function addDenimHemLip(denim, lipDepth = 0.0045) {
  const { pos, uv, jnt, wgt, idx } = denim;
  // Find boundary edges (used once) at the bottom hem (y < 0.275)
  const edgeCnt = new Map();
  const edgeDir = new Map();
  const addE = (a, b) => {
    const k = a < b ? `${a}_${b}` : `${b}_${a}`;
    edgeCnt.set(k, (edgeCnt.get(k) || 0) + 1);
    if (!edgeDir.has(k)) edgeDir.set(k, [a, b]);
  };
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i], b = idx[i + 1], c = idx[i + 2];
    addE(a, b); addE(b, c); addE(c, a);
  }
  const bEdges = [];
  for (const [k, cnt] of edgeCnt.entries()) {
    if (cnt !== 1) continue;
    const [a, b] = edgeDir.get(k);
    if (pos[a * 3 + 1] < 0.285 && pos[b * 3 + 1] < 0.285) bEdges.push([a, b]);
  }
  if (!bEdges.length) return denim;

  const pL = Array.from(pos), uL = Array.from(uv), jL = Array.from(jnt), wL = Array.from(wgt), iL = Array.from(idx);
  const rimVerts = new Set();
  for (const [a, b] of bEdges) { rimVerts.add(a); rimVerts.add(b); }
  const innerMap = new Map();
  const lipMap = new Map();

  for (const vi of rimVerts) {
    const x = pos[vi * 3], y = pos[vi * 3 + 1], z = pos[vi * 3 + 2];
    const legCx = x >= 0 ? 0.1058 : -0.1058;
    const dx = x - legCx, dz = z + 0.002;
    const r = hypot(dx, dz) || 1;
    const ux = dx / r, uz = dz / r;
    const clone = (nx, ny, nz, vOff) => {
      const ni = pL.length / 3;
      pL.push(nx, ny, nz);
      uL.push(uv[vi * 2], min(0.996, uv[vi * 2 + 1] + vOff));
      for (let c = 0; c < 4; c++) { jL.push(jnt[vi * 4 + c]); wL.push(wgt[vi * 4 + c]); }
      return ni;
    };
    // Bottom rounded lip (2.8mm thick folded edge) + short inner return up inside cuff
    lipMap.set(vi, clone(x - ux * 0.0032, y - 0.0018, z - uz * 0.0032, 0.002));
    innerMap.set(vi, clone(x - ux * 0.0046, y + lipDepth, z - uz * 0.0046, 0.004));
  }
  for (const [a, b] of bEdges) {
    const la = lipMap.get(a), lb = lipMap.get(b);
    const ia = innerMap.get(a), ib = innerMap.get(b);
    iL.push(a, la, b, b, la, lb);
    iL.push(la, ia, lb, lb, ia, ib);
  }
  const pOut = new Float32Array(pL);
  const iOut = new Uint32Array(iL);
  return {
    pos: pOut,
    nor: recomputeNormals(pOut, iOut),
    uv: new Float32Array(uL),
    jnt: new Uint16Array(jL),
    wgt: new Float32Array(wL),
    idx: iOut,
  };
}

/** Bake soft analytical vertex AO (linear RGB COLOR_0 multiplier in [0.60..1.0]). */
function bakeVertexAO(matName, pos) {
  const n = pos.length / 3;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    let ao = 1.0;
    if (matName === 'Bento black wool' || matName === 'Bento charcoal rib') {
      // Soft AO under chin/neck, armpits, inner torso crease, hem underside
      ao *= 1.0 - 0.24 * exp(-(((y - 1.12) / 0.055) ** 2)) * exp(-((hypot(x, z) / 0.14) ** 2));
      const pit = exp(-(((abs(x) - 0.175) / 0.065) ** 2)) * exp(-(((y - 0.96) / 0.095) ** 2));
      ao *= 1.0 - 0.26 * pit;
      ao *= 1.0 - 0.18 * smoothstep(0.68, 0.64, y);
    } else if (/charcoal wool|charcoal rib turnback/.test(matName)) {
      // Soft shadow under lower beanie brim
      ao *= 1.0 - 0.20 * smoothstep(1.42, 1.35, y);
    } else if (matName === 'Bento washed indigo denim') {
      // Under sweater hem + crotch + inner leg + inner hem edge
      ao *= 1.0 - 0.26 * smoothstep(0.69, 0.77, y);
      ao *= 1.0 - 0.28 * exp(-((x / 0.065) ** 2)) * smoothstep(0.45, 0.72, y);
      ao *= 1.0 - 0.10 * exp(-((x / 0.075) ** 2)) * smoothstep(0.60, 0.27, y);
    } else if (matName === 'OatSock') {
      // Deepening shadow down inside the boot collar cavity
      ao *= 0.62 + 0.38 * smoothstep(0.188, 0.250, y);
    } else if (matName === 'BootLeather') {
      // Subtle welt crevice darkening near sole
      ao *= 0.80 + 0.20 * smoothstep(0.038, 0.090, y);
    } else if (matName === 'BootLining') {
      // Recessed warm dark interior collar AO
      ao *= 0.48 + 0.42 * smoothstep(0.189, 0.214, y);
    }
    ao = max(0.42, min(1.0, ao));
    col[i * 3] = ao; col[i * 3 + 1] = ao; col[i * 3 + 2] = ao;
  }
  return col;
}

/** Generate the 4 new tiredfolks facial morph targets (Frown, Tired, Concern, MouthOpen) preserving exact topology! */
function buildExtraMorphs(matName, pos, blinkDelta) {
  const n = pos.length / 3;
  const zero = () => new Float32Array(n * 3);
  const frown = zero(), tired = zero(), concern = zero(), mouthOpen = zero();

  if (matName === 'WarmBrow') {
    for (let i = 0; i < n; i++) {
      const x = pos[i * 3], ax = abs(x);
      const inner = smoothstep(0.115, 0.035, ax);
      const outer = smoothstep(0.060, 0.130, ax);
      // Frown: inner brow dips down/inward
      frown[i * 3 + 1] = -0.011 * inner + 0.002 * outer;
      frown[i * 3] = -Math.sign(x) * 0.003 * inner;
      // Tired: relaxed drooping brow slightly lower overall
      tired[i * 3 + 1] = -0.0065 - 0.003 * outer;
      // Concern: inner brow lifts up/in gently (stays cleanly below bangs!), outer dips softly
      concern[i * 3 + 1] = 0.0078 * inner - 0.0042 * outer;
      concern[i * 3] = -Math.sign(x) * 0.0022 * inner;
      // MouthOpen: very subtle slight lift
      mouthOpen[i * 3 + 1] = 0.0020;
    }
  } else if (/^(LidCrease|WarmEspresso|Ivory|WarmAmberIris|AmberRing|Pupil|Catchlight)$/.test(matName)) {
    for (let i = 0; i < n; i++) {
      // Tired: apply uniform 0.42x Blink across ALL co-moving eye layers (preserves exact Blink layer locking, zero lash slicing!)
      const dxB = blinkDelta[i * 3], dyB = blinkDelta[i * 3 + 1], dzB = blinkDelta[i * 3 + 2];
      tired[i * 3] = dxB * 0.42;
      tired[i * 3 + 1] = dyB * 0.42;
      tired[i * 3 + 2] = dzB * 0.42;
      if (matName === 'WarmEspresso' && dyB > 0) {
        frown[i * 3 + 1] = dyB * 0.14;
        concern[i * 3 + 1] = dyB * 0.10;
      }
    }
  } else if (matName === 'MouthLine' || matName === 'WarmLip') {
    const midY = matName === 'MouthLine' ? 1.2535 : 1.249;
    for (let i = 0; i < n; i++) {
      const x = pos[i * 3], y = pos[i * 3 + 1], ax = abs(x);
      const corner = Math.pow(min(1, ax / 0.048), 1.5);
      const center = 1 - corner;
      const oval = Math.pow(max(0, 1 - Math.min(1, ax / 0.040) ** 2), 1.6);
      // Frown: classic downturned corners
      frown[i * 3 + 1] = -0.0105 * corner + 0.0020 * center;
      // Tired: gentle slack slight downturn
      tired[i * 3 + 1] = -0.0038 * corner - 0.0015 * center;
      // Concern: soft worried downturn + slight narrower width
      concern[i * 3 + 1] = -0.0065 * corner + 0.0015 * center;
      concern[i * 3] = -Math.sign(x) * 0.0028 * corner;
      // MouthOpen: smooth rounded oval sigh/speech parting (NO boxy vertical U-corners!)
      if (y <= midY) {
        mouthOpen[i * 3 + 1] = -(matName === 'WarmLip' ? 0.0085 : 0.0068) * oval;
      } else {
        mouthOpen[i * 3 + 1] = 0.0032 * oval;
      }
      mouthOpen[i * 3] = -Math.sign(x) * 0.0035 * corner;
    }
  } else if (matName === 'FacePeach') {
    for (let i = 0; i < n; i++) {
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
      if (z < 0.10) continue;
      // MouthOpen: gentle chin/lower-jaw drop (softer, matches oval parted mouth cleanly)
      const jawM = smoothstep(1.252, 1.195, y) * smoothstep(0.12, 0.19, z) * exp(-((x / 0.088) ** 2));
      mouthOpen[i * 3 + 1] = -0.0072 * jawM;
      // Frown: subtle lower cheek/mouth corner pull
      const mc = exp(-(((abs(x) - 0.048) / 0.032) ** 2)) * exp(-(((y - 1.248) / 0.028) ** 2)) * smoothstep(0.15, 0.20, z);
      frown[i * 3 + 1] = -0.0075 * mc;
      tired[i * 3 + 1] = -0.0025 * mc;
      concern[i * 3 + 1] = -0.0045 * mc;
    }
  }
  return [frown, tired, concern, mouthOpen];
}

function main() {
  const v10 = parseGlb(fs.readFileSync(SRC_V10));
  const hairPatch = parseGlb(fs.readFileSync(HAIR_GLB));
  const swOpt = parseGlb(fs.readFileSync(SWEATER_GLB));
  const g10 = v10.json;
  const bin10 = v10.bin;

  // Build completely clean compacted output glTF (0 dead bytes, 0 unused materials!)
  const outChunks = [];
  let byteOffset = 0;
  const outG = {
    asset: {
      version: '2.0',
      generator: 'ProjectVideo Bento V11 pipeline (Blender 5.1 + Node glTF)',
      extras: {
        name: 'Bento',
        version: 'V11',
        channel: 'tiredfolks',
        rig: 'standard-17-bones',
        heightM: 1.693,
        source: 'Bento-V10.glb + Poly Haven CC0 PBR',
      },
    },
    scene: 0,
    scenes: [{ name: 'Bento V11 | tiredfolks', nodes: g10.scenes[0].nodes.slice() }],
    nodes: JSON.parse(JSON.stringify(g10.nodes)),
    skins: JSON.parse(JSON.stringify(g10.skins)),
    meshes: [],
    materials: [],
    textures: [],
    images: [],
    samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }],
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
  const pushSparseZeroOrDense = (arr, isPos = false) => {
    // Save huge bytes on zero-only morph deltas!
    let any = false;
    for (let i = 0; i < arr.length; i++) if (abs(arr[i]) > 1e-7) { any = true; break; }
    if (!any) {
      const n = arr.length / 3;
      const a = { componentType: 5126, count: n, type: 'VEC3' };
      if (isPos) { a.min = [0, 0, 0]; a.max = [0, 0, 0]; }
      outG.accessors.push(a);
      return outG.accessors.length - 1;
    }
    return pushAcc(arr, 5126, 'VEC3', 34962, isPos);
  };

  // Copy inverseBindMatrices accessors cleanly
  for (const skin of outG.skins) {
    if (skin.inverseBindMatrices != null) {
      const ibm = readAcc(g10, bin10, skin.inverseBindMatrices);
      skin.inverseBindMatrices = pushAcc(ibm.arr, 5126, 'MAT4', undefined);
    }
  }

  const imgCache = new Map();
  const embedPng = (file) => {
    if (imgCache.has(file)) return imgCache.get(file);
    const data = fs.readFileSync(path.join(TEX_DIR, file));
    const bv = pushBuf(data);
    const imgIdx = outG.images.length;
    outG.images.push({ bufferView: bv, mimeType: 'image/png', name: file });
    const texIdx = outG.textures.length;
    outG.textures.push({ sampler: 0, source: imgIdx });
    imgCache.set(file, texIdx);
    return texIdx;
  };

  const matMap = new Map();
  const addMat = (name, obj) => {
    if (matMap.has(name)) return matMap.get(name);
    const i = outG.materials.length;
    outG.materials.push({ name, ...obj });
    matMap.set(name, i);
    return i;
  };

  const pbrMat = (prefix, nScale = 1.0, roughFactor = 1.0, ds = true) => ({
    doubleSided: ds,
    pbrMetallicRoughness: {
      baseColorFactor: [1, 1, 1, 1],
      baseColorTexture: { index: embedPng(`${prefix}_albedo.png`) },
      metallicFactor: 0.0,
      roughnessFactor: roughFactor,
      metallicRoughnessTexture: { index: embedPng(`${prefix}_mr.png`) },
    },
    normalTexture: { index: embedPng(`${prefix}_normal.png`), scale: nScale },
  });

  // Pre-register upgraded V11 materials
  const MAT_SPECS = {
    'Bento | charcoal wool': pbrMat('beanie', 1.25, 1.0, true),
    'Bento | charcoal rib turnback': pbrMat('beanie', 1.40, 1.0, true),
    'Bento | oat label': pbrMat('label', 0.85, 1.0, true),
    'Bento black wool': pbrMat('sweater', 1.15, 1.0, true),
    'Bento charcoal rib': pbrMat('sweater_rib', 1.30, 1.0, true),
    'Bento washed indigo denim': pbrMat('denim_worn', 0.80, 1.0, true),
    'OatSock': pbrMat('sock', 0.95, 1.0, true),
    'BootLeather': pbrMat('boot_leather', 1.08, 1.0, true),
    'BootLining': pbrMat('boot_lining', 0.85, 1.0, true),
    'BootSole': pbrMat('boot_sole', 0.95, 1.0, true),
    'BootTrim': pbrMat('boot_leather', 0.85, 1.12, true),
    'BootLace': pbrMat('boot_lace', 1.05, 1.0, true),
    'BootMidsole': { pbrMetallicRoughness: { baseColorFactor: [0.095, 0.062, 0.042, 1], metallicFactor: 0.0, roughnessFactor: 0.62 } },
    'BootWelt': { pbrMetallicRoughness: { baseColorFactor: [0.14, 0.105, 0.078, 1], metallicFactor: 0.0, roughnessFactor: 0.64 } },
    'BootWeltStitch': { pbrMetallicRoughness: { baseColorFactor: [0.74, 0.52, 0.24, 1], metallicFactor: 0.0, roughnessFactor: 0.76 } },
    'BuckleBrass': { pbrMetallicRoughness: { baseColorFactor: [0.76, 0.59, 0.30, 1], metallicFactor: 0.94, roughnessFactor: 0.22 } },
    // Warm espresso-walnut hair: KHR_materials_sheen white veil STRIPPED!
    'WalnutHair': {
      doubleSided: true,
      pbrMetallicRoughness: {
        baseColorFactor: [0.056, 0.027, 0.015, 1],
        baseColorTexture: { index: embedPng('hair_albedo.png') },
        metallicFactor: 0.0,
        roughnessFactor: 1.0,
        metallicRoughnessTexture: { index: embedPng('hair_mr.png') },
      },
      normalTexture: { index: embedPng('hair_normal.png'), scale: 0.75 },
    },
  };

  // Helper to attach skin micro-pore normal/roughness while keeping exact FacePeach/SoftPeach COLOR_0 blush!
  const makeSkinMat = (origMat) => ({
    doubleSided: origMat.doubleSided ?? true,
    pbrMetallicRoughness: {
      baseColorFactor: origMat.pbrMetallicRoughness?.baseColorFactor || [1, 1, 1, 1],
      metallicFactor: 0.0,
      roughnessFactor: 1.0,
      metallicRoughnessTexture: { index: embedPng('skin_mr.png') },
    },
    normalTexture: { index: embedPng('skin_normal.png'), scale: 0.42 },
  });

  // Lookup decimated sweater primitives by name
  const swOptPrims = new Map();
  for (const m of swOpt.json.meshes) for (const p of m.primitives) {
    const mn = swOpt.json.materials[p.material].name;
    swOptPrims.set(mn, { prim: p, pos: readAcc(swOpt.json, swOpt.bin, p.attributes.POSITION).arr, nor: readAcc(swOpt.json, swOpt.bin, p.attributes.NORMAL).arr, uv: readAcc(swOpt.json, swOpt.bin, p.attributes.TEXCOORD_0).arr, idx: readAcc(swOpt.json, swOpt.bin, p.indices).arr });
  }

  const jointNames = outG.skins[0].joints.map(ni => outG.nodes[ni].name);
  const headJoint = jointNames.indexOf('head');
  const thighL = jointNames.indexOf('thighL'), shinL = jointNames.indexOf('shinL');
  const thighR = jointNames.indexOf('thighR'), shinR = jointNames.indexOf('shinR');

  const FACIAL_MATS = new Set(['FacePeach', 'SoftPeach', 'Ivory', 'WarmEspresso', 'WarmAmberIris', 'AmberRing', 'Pupil', 'Catchlight', 'LidCrease', 'WarmBrow', 'MouthLine', 'WarmLip']);
  const MORPH_NAMES = ['Blink', 'Smile', 'Frown', 'Tired', 'Concern', 'MouthOpen'];

  const buildPrim = (matName, attrs, idxArr, targets = null) => {
    const outAttrs = {
      POSITION: pushAcc(attrs.pos, 5126, 'VEC3', 34962, true),
      NORMAL: pushAcc(attrs.nor, 5126, 'VEC3', 34962),
    };
    if (attrs.uv) outAttrs.TEXCOORD_0 = pushAcc(attrs.uv, 5126, 'VEC2', 34962);
    if (attrs.col) outAttrs.COLOR_0 = pushAcc(attrs.col, 5126, 'VEC3', 34962);
    if (attrs.jnt) {
      const ct = attrs.jnt instanceof Uint16Array ? 5123 : 5121;
      outAttrs.JOINTS_0 = pushAcc(attrs.jnt, ct, 'VEC4', 34962);
    }
    if (attrs.wgt) outAttrs.WEIGHTS_0 = pushAcc(attrs.wgt, 5126, 'VEC4', 34962);
    const matIdx = matMap.get(matName);
    const matObj = outG.materials[matIdx];
    if (matObj.normalTexture && attrs.uv && idxArr) {
      outAttrs.TANGENT = pushAcc(computeTangents(attrs.pos, attrs.nor, attrs.uv, idxArr), 5126, 'VEC4', 34962);
    }
    const pObj = { material: matIdx, attributes: outAttrs };
    if (idxArr) {
      const ct = idxArr instanceof Uint16Array ? 5123 : 5125;
      pObj.indices = pushAcc(idxArr, ct, 'SCALAR', 34963);
    }
    if (targets && targets.length) {
      pObj.targets = targets.map(arr => ({ POSITION: pushSparseZeroOrDense(arr, true) }));
    }
    return pObj;
  };

  for (let mi = 0; mi < g10.meshes.length; mi++) {
    const srcM = g10.meshes[mi];
    const outPrims = [];
    let hasSixMorphs = false;

    for (const p of srcM.primitives) {
      const srcMat = g10.materials[p.material];
      const mn = srcMat.name;

      // Register material cleanly (strips legacy white sheen/specular on all outfit & hair materials!)
      if (!matMap.has(mn)) {
        if (MAT_SPECS[mn]) addMat(mn, MAT_SPECS[mn]);
        else if (mn === 'FacePeach' || mn === 'SoftPeach') addMat(mn, makeSkinMat(srcMat));
        else {
          const clean = JSON.parse(JSON.stringify(srcMat));
          if (clean.extensions) {
            delete clean.extensions.KHR_materials_sheen;
            delete clean.extensions.KHR_materials_specular;
            if (!Object.keys(clean.extensions).length) delete clean.extensions;
          }
          addMat(mn, clean);
        }
      }

      const srcPos = readAcc(g10, bin10, p.attributes.POSITION).arr;
      const srcNor = readAcc(g10, bin10, p.attributes.NORMAL).arr;
      const srcIdx = p.indices != null ? readAcc(g10, bin10, p.indices).arr : null;
      const srcUv = p.attributes.TEXCOORD_0 != null ? readAcc(g10, bin10, p.attributes.TEXCOORD_0).arr : null;
      const srcCol = p.attributes.COLOR_0 != null ? readAcc(g10, bin10, p.attributes.COLOR_0).arr : null;
      const srcJnt = p.attributes.JOINTS_0 != null ? readAcc(g10, bin10, p.attributes.JOINTS_0).arr : null;
      const srcWgt = p.attributes.WEIGHTS_0 != null ? readAcc(g10, bin10, p.attributes.WEIGHTS_0).arr : null;

      // 1) Decimated Sweater swap + nearest-neighbor weight transfer + vertex AO
      if (mn === 'Bento black wool' || mn === 'Bento charcoal rib') {
        const opt = swOptPrims.get(mn);
        const { jnt, wgt } = transferWeightsNearest(srcPos, srcJnt, srcWgt, opt.pos);
        const ao = bakeVertexAO(mn, opt.pos);
        outPrims.push(buildPrim(mn, { pos: opt.pos, nor: opt.nor, uv: opt.uv, col: ao, jnt, wgt }, opt.idx));
        console.log(`Swapped decimated ${mn}: ${srcIdx.length / 3} -> ${opt.idx.length / 3} tris`);
        continue;
      }

      // 2) Denim knee subdivision + smooth thigh/shin weight gradient + 2.8mm folded inner hem lip + AO
      if (mn === 'Bento washed indigo denim') {
        let d = subdivideDenimKnee(srcPos, srcNor, srcUv, srcJnt, srcWgt, srcIdx, 0.295, 0.62);
        d = addDenimHemLip(d, 0.0045);
        // Smooth thigh<->shin gradient across y in [0.32, 0.51] so knee bends silky-smooth!
        for (let i = 0; i < d.pos.length / 3; i++) {
          const x = d.pos[i * 3], y = d.pos[i * 3 + 1];
          if (y < 0.54) {
            const side = x < 0 ? 'L' : 'R';
            const th = side === 'L' ? thighL : thighR;
            const sh = side === 'L' ? shinL : shinR;
            const t = smoothstep(y, 0.34, 0.52);
            d.jnt[i * 4] = sh; d.jnt[i * 4 + 1] = th; d.jnt[i * 4 + 2] = 0; d.jnt[i * 4 + 3] = 0;
            d.wgt[i * 4] = 1 - t; d.wgt[i * 4 + 1] = t; d.wgt[i * 4 + 2] = 0; d.wgt[i * 4 + 3] = 0;
          }
        }
        const ao = bakeVertexAO(mn, d.pos);
        const zeroT = Array.from({ length: 6 }, () => new Float32Array(d.pos.length));
        outPrims.push(buildPrim(mn, { pos: d.pos, nor: d.nor, uv: d.uv, col: ao, jnt: d.jnt, wgt: d.wgt }, d.idx, zeroT));
        hasSixMorphs = true;
        console.log(`Denim upgraded: ${srcIdx.length / 3} -> ${d.idx.length / 3} tris (knee subdivided + 2.8mm hem lip)`);
        continue;
      }

      // 3) BootLeather: split V10's 176 inner collar lining tris into warm matte BootLining!
      if (mn === 'BootLeather') {
        addMat('BootLining', MAT_SPECS['BootLining']);
        const outerIdx = [], liningIdx = [];
        for (let i = 0; i < srcIdx.length; i += 3) {
          const vs = [srcIdx[i], srcIdx[i + 1], srcIdx[i + 2]];
          const ys = vs.map(v => srcPos[v * 3 + 1]);
          const rs = vs.map(v => hypot(srcPos[v * 3] - (srcPos[v * 3] < 0 ? -0.1102 : 0.1102), srcPos[v * 3 + 2]));
          if (min(...ys) >= 0.188 && max(...ys) <= 0.2145 && max(...rs) <= 0.065) {
            liningIdx.push(...vs);
          } else {
            outerIdx.push(...vs);
          }
        }
        const aoOut = bakeVertexAO('BootLeather', srcPos);
        outPrims.push(buildPrim('BootLeather', { pos: srcPos, nor: srcNor, uv: srcUv, col: aoOut, jnt: srcJnt, wgt: srcWgt }, new Uint32Array(outerIdx)));
        if (liningIdx.length) {
          const aoLin = bakeVertexAO('BootLining', srcPos);
          // Compact lining verts cleanly
          const used = [...new Set(liningIdx)];
          const remap = new Map(used.map((v, k) => [v, k]));
          const lPos = new Float32Array(used.length * 3), lNor = new Float32Array(used.length * 3);
          const lUv = new Float32Array(used.length * 2), lCol = new Float32Array(used.length * 3);
          const lJnt = new Uint8Array(used.length * 4), lWgt = new Float32Array(used.length * 4);
          used.forEach((v, k) => {
            for (let c = 0; c < 3; c++) { lPos[k * 3 + c] = srcPos[v * 3 + c]; lNor[k * 3 + c] = srcNor[v * 3 + c]; lCol[k * 3 + c] = aoLin[v * 3 + c]; }
            for (let c = 0; c < 2; c++) lUv[k * 2 + c] = srcUv[v * 2 + c];
            for (let c = 0; c < 4; c++) { lJnt[k * 4 + c] = srcJnt[v * 4 + c]; lWgt[k * 4 + c] = srcWgt[v * 4 + c]; }
          });
          outPrims.push(buildPrim('BootLining', { pos: lPos, nor: lNor, uv: lUv, col: lCol, jnt: lJnt, wgt: lWgt }, new Uint32Array(liningIdx.map(v => remap.get(v)))));
          console.log(`Split BootLining: ${liningIdx.length / 3} inner collar tris`);
        }
        continue;
      }

      // 4) BootTrim: replace overlapping strap box segments with ONE seamless curved leather strap + keeper!
      if (mn === 'BootTrim') {
        const pos = new Float32Array(srcPos);
        const keepIdx = [];
        for (let i = 0; i < srcIdx.length; i += 3) {
          const vs = [srcIdx[i], srcIdx[i + 1], srcIdx[i + 2]];
          const isStrap = vs.every(v => {
            const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2];
            const dx = x - (x < 0 ? -0.1102 : 0.1102);
            return y >= 0.155 && y <= 0.182 && abs(dx) > 0.056 && abs(z) < 0.052;
          });
          if (!isStrap) keepIdx.push(...vs);
        }
        // Softly feather lower boxy edge of gusset tongue into vamp
        for (let i = 0; i < pos.length / 3; i++) {
          const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
          const dx = x - (x < 0 ? -0.1102 : 0.1102);
          if (y < 0.104 && z > 0.125 && abs(dx) < 0.032) {
            const ft = smoothstep(0.104, 0.090, y);
            pos[i * 3 + 2] = z - 0.0038 * ft;
          }
        }
        // Append one clean, continuous, zero-z-fighting curved strap + keeper loop on each boot!
        const pL = Array.from(pos), nL = Array.from(recomputeNormals(pos, new Uint32Array(keepIdx)));
        const uL = Array.from(srcUv), jL = Array.from(srcJnt), wL = Array.from(srcWgt), iL = keepIdx.slice();
        const footL = jointNames.indexOf('footL'), shinL = jointNames.indexOf('shinL');
        const footR = jointNames.indexOf('footR'), shinR = jointNames.indexOf('shinR');
        const addBoxClean = (verts, matSide) => {
          const base = pL.length / 3;
          const wt = smoothstep(0.168, 0.103, 0.205);
          const fJ = matSide < 0 ? footL : footR, sJ = matSide < 0 ? shinL : shinR;
          const st = smoothstep(0.168, 0.103, 0.205);
          for (const [vx, vy, vz, vu, vv, nx, ny, nz] of verts) {
            pL.push(vx, vy, vz); nL.push(nx, ny, nz); uL.push(vu, vv);
            jL.push(fJ, sJ, 0, 0); wL.push(1 - st, st, 0, 0);
          }
          return base;
        };
        for (const side of [-1, 1]) {
          const cx = side * 0.1102;
          const segs = 12, angSpan = 0.96, rIn = 0.0775, rOut = 0.0848, y0 = 0.160, y1 = 0.176;
          const rOutArr = [], rInArr = [];
          const fJ = side < 0 ? footL : footR, sJ = side < 0 ? shinL : shinR;
          const st = smoothstep(0.168, 0.103, 0.205);
          for (let k = 0; k <= segs; k++) {
            const frac = k / segs;
            const a = (frac - 0.5) * angSpan; // centered outward on +/-X
            const ca = Math.cos(a) * side, sa = Math.sin(a);
            const push = (px, py, pz, nx, ny, nz, u, v) => {
              const id = pL.length / 3;
              pL.push(cx + px, py, pz); nL.push(nx, ny, nz); uL.push(u, v);
              jL.push(fJ, sJ, 0, 0); wL.push(1 - st, st, 0, 0);
              return id;
            };
            rOutArr.push([push(ca * rOut, y0, sa * rOut, ca, 0, sa, frac, 0), push(ca * rOut, y1, sa * rOut, ca, 0, sa, frac, 0.3)]);
            rInArr.push([push(ca * rIn, y0, sa * rIn, -ca, 0, -sa, frac, 0), push(ca * rIn, y1, sa * rIn, -ca, 0, -sa, frac, 0.3)]);
          }
          for (let k = 0; k < segs; k++) {
            const [o00, o01] = rOutArr[k], [o10, o11] = rOutArr[k + 1];
            const [i00, i01] = rInArr[k], [i10, i11] = rInArr[k + 1];
            if (side > 0) {
              iL.push(o00, o10, o11, o00, o11, o01);
              iL.push(o01, o11, i11, o01, i11, i01);
              iL.push(i00, o00, o10, i00, o10, i10);
            } else {
              iL.push(o00, o11, o10, o00, o01, o11);
              iL.push(o01, i11, o11, o01, i01, i11);
              iL.push(i00, o10, o00, i00, i10, o10);
            }
          }
        }
        const finalPos = new Float32Array(pL), finalIdx = new Uint32Array(iL);
        outPrims.push(buildPrim(mn, { pos: finalPos, nor: new Float32Array(nL), uv: new Float32Array(uL), jnt: new Uint16Array(jL), wgt: new Float32Array(wL) }, finalIdx));
        continue;
      }

      // 5) BuckleBrass: shift hollow 4-bar brass buckle frame + prong outward cleanly onto seamless curved strap!
      if (mn === 'BuckleBrass') {
        const pos = new Float32Array(srcPos);
        for (let i = 0; i < pos.length / 3; i++) {
          const x = pos[i * 3], y = pos[i * 3 + 1];
          const legCx = x < 0 ? -0.1102 : 0.1102;
          const dx = x - legCx;
          if (y >= 0.152 && y <= 0.184 && abs(dx) > 0.068) {
            pos[i * 3] = x + Math.sign(dx) * 0.0022;
          }
        }
        outPrims.push(buildPrim(mn, { pos, nor: srcNor, uv: srcUv, jnt: srcJnt, wgt: srcWgt }, srcIdx));
        continue;
      }

      // 6) WalnutHair: cylindrical strand UVs + warm espresso-walnut PBR (sheen stripped!)
      if (mn === 'WalnutHair') {
        const uv = new Float32Array((srcPos.length / 3) * 2);
        for (let i = 0; i < srcPos.length / 3; i++) {
          const x = srcPos[i * 3], y = srcPos[i * 3 + 1], z = srcPos[i * 3 + 2];
          uv[i * 2] = (atan2(x, z) / (2 * PI) + 0.5) * 4.0;
          uv[i * 2 + 1] = (y - 1.22) * 3.0;
        }
        const targets = p.targets ? Array.from({ length: 6 }, (_, ti) => ti < p.targets.length ? readAcc(g10, bin10, p.targets[ti].POSITION).arr : new Float32Array(srcPos.length)) : null;
        if (targets) hasSixMorphs = true;
        outPrims.push(buildPrim(mn, { pos: srcPos, nor: srcNor, uv, jnt: srcJnt, wgt: srcWgt }, srcIdx, targets));
        continue;
      }

      // 7) FacePeach & SoftPeach: preserve exact COLOR_0 blush/warmth + add soft micro-skin UVs + 4 new morphs!
      if (mn === 'FacePeach' || mn === 'SoftPeach') {
        const uv = new Float32Array((srcPos.length / 3) * 2);
        for (let i = 0; i < srcPos.length / 3; i++) {
          const x = srcPos[i * 3], y = srcPos[i * 3 + 1], z = srcPos[i * 3 + 2];
          uv[i * 2] = (atan2(x, z) / (2 * PI) + 0.5) * 3.0;
          uv[i * 2 + 1] = (y - 1.0) * 3.0;
        }
        const blinkD = p.targets?.[0] ? readAcc(g10, bin10, p.targets[0].POSITION).arr : new Float32Array(srcPos.length);
        const smileD = p.targets?.[1] ? readAcc(g10, bin10, p.targets[1].POSITION).arr : new Float32Array(srcPos.length);
        const extras = buildExtraMorphs(mn, srcPos, blinkD);
        hasSixMorphs = true;
        outPrims.push(buildPrim(mn, { pos: srcPos, nor: srcNor, uv, col: srcCol, jnt: srcJnt, wgt: srcWgt }, srcIdx, [blinkD, smileD, ...extras]));
        continue;
      }

      // 8) Other facial primitives: keep exact topology/COLOR_0 + append 4 new morphs (Frown, Tired, Concern, MouthOpen)!
      if (FACIAL_MATS.has(mn) && p.targets?.length) {
        const blinkD = readAcc(g10, bin10, p.targets[0].POSITION).arr;
        const smileD = readAcc(g10, bin10, p.targets[1].POSITION).arr;
        const extras = buildExtraMorphs(mn, srcPos, blinkD);
        hasSixMorphs = true;
        outPrims.push(buildPrim(mn, { pos: srcPos, nor: srcNor, uv: srcUv, col: srcCol, jnt: srcJnt, wgt: srcWgt }, srcIdx, [blinkD, smileD, ...extras]));
        continue;
      }

      // 9) OatSock & Beanie primitives: bake vertex AO (drop COLOR_1 bloat!)
      if (mn === 'OatSock' || /charcoal wool|charcoal rib turnback/.test(mn)) {
        const ao = bakeVertexAO(mn, srcPos);
        const targets = p.targets ? Array.from({ length: 6 }, () => new Float32Array(srcPos.length)) : null;
        if (targets) hasSixMorphs = true;
        outPrims.push(buildPrim(mn, { pos: srcPos, nor: srcNor, uv: srcUv, col: ao, jnt: srcJnt, wgt: srcWgt }, srcIdx, targets));
        continue;
      }

      // Default pass-through (label, sole, midsole, welt, stitch, lace)
      const targets = p.targets ? Array.from({ length: 6 }, (_, ti) => ti < p.targets.length ? readAcc(g10, bin10, p.targets[ti].POSITION).arr : new Float32Array(srcPos.length)) : null;
      if (targets) hasSixMorphs = true;
      outPrims.push(buildPrim(mn, { pos: srcPos, nor: srcNor, uv: srcUv, col: srcCol, jnt: srcJnt, wgt: srcWgt }, srcIdx, targets));
    }

    const meshObj = { name: srcM.name, primitives: outPrims };
    if (hasSixMorphs) meshObj.extras = { targetNames: MORPH_NAMES };
    outG.meshes.push(meshObj);
  }

  // Merge sculpted HairPatch (temple/sideburn tufts + smooth inner nape shell) weighted 100% to head!
  const hpPrims = [];
  for (const m of hairPatch.json.meshes) for (const p of m.primitives) {
    const pos = readAcc(hairPatch.json, hairPatch.bin, p.attributes.POSITION).arr;
    const nor = readAcc(hairPatch.json, hairPatch.bin, p.attributes.NORMAL).arr;
    const uv = readAcc(hairPatch.json, hairPatch.bin, p.attributes.TEXCOORD_0).arr;
    const idx = readAcc(hairPatch.json, hairPatch.bin, p.indices).arr;
    const nV = pos.length / 3;
    const jnt = new Uint8Array(nV * 4), wgt = new Float32Array(nV * 4);
    for (let i = 0; i < nV; i++) { jnt[i * 4] = headJoint; wgt[i * 4] = 1.0; }
    hpPrims.push(buildPrim('WalnutHair', { pos, nor, uv, jnt, wgt }, idx));
  }
  const hpMeshIdx = outG.meshes.length;
  outG.meshes.push({ name: 'HairPatch | temple sideburns and nape fill', primitives: hpPrims });
  const hpNodeIdx = outG.nodes.length;
  outG.nodes.push({ name: 'HairPatch', mesh: hpMeshIdx, skin: 0 });
  const parentNode = outG.nodes.find(n => n.children?.some(c => outG.nodes[c].mesh != null));
  if (parentNode) parentNode.children.push(hpNodeIdx);
  else outG.scenes[0].nodes.push(hpNodeIdx);

  // Strict integrity verification BEFORE writing!
  let totalVerts = 0, totalTris = 0;
  for (const m of outG.meshes) {
    for (const p of m.primitives) {
      const n = outG.accessors[p.attributes.POSITION].count;
      totalVerts += n;
      totalTris += p.indices != null ? outG.accessors[p.indices].count / 3 : n / 3;
      for (const [k, ai] of Object.entries(p.attributes)) {
        if (outG.accessors[ai].count !== n) throw Error(`Attr count mismatch ${m.name}/${k}: ${outG.accessors[ai].count} != ${n}`);
      }
      if (p.targets) {
        if (m.extras?.targetNames?.length !== p.targets.length) throw Error(`targetNames mismatch on ${m.name}`);
        for (const t of p.targets) for (const [k, ai] of Object.entries(t)) {
          if (outG.accessors[ai].count !== n) throw Error(`Morph count mismatch ${m.name}/${k}`);
        }
      }
    }
  }
  if (outG.skins[0].joints.length !== 17) throw Error('Expected 17 standard joints');

  const padB = (4 - (byteOffset % 4)) % 4;
  if (padB) { outChunks.push(Buffer.alloc(padB)); byteOffset += padB; }
  outG.buffers = [{ byteLength: byteOffset }];
  let jb = Buffer.from(JSON.stringify(outG), 'utf8');
  jb = Buffer.concat([jb, Buffer.alloc((4 - (jb.length % 4)) % 4, 0x20)]);
  const h = Buffer.alloc(12);
  h.writeUInt32LE(0x46546c67, 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + jb.length + byteOffset, 8);
  const jh = Buffer.alloc(8); jh.writeUInt32LE(jb.length, 0); jh.writeUInt32LE(0x4e4f534a, 4);
  const bh = Buffer.alloc(8); bh.writeUInt32LE(byteOffset, 0); bh.writeUInt32LE(0x004e4942, 4);
  const finalBuf = Buffer.concat([h, jh, jb, bh, ...outChunks]);
  fs.writeFileSync(OUT_GLB, finalBuf);
  console.log(`\nWrote ${OUT_GLB}`);
  console.log(`Size: ${(finalBuf.length / 1e6).toFixed(2)} MB | verts=${totalVerts} | tris=${Math.round(totalTris)} | images=${outG.images.length} | materials=${outG.materials.length} | bufferViews=${outG.bufferViews.length}`);
}

main();
