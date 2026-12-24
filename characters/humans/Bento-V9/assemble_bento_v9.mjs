/**
 * Assemble Bento-V9.glb deterministically from:
 *  1) Canonical Bento-V7.glb (preserves exact 17 bones, MouthLine/WarmLip topology, Blink/Smile morphs, SoftPeach islands)
 *  2) Real Poly Haven CC0 photo-scanned PBR maps (knitted_fleece, denim_fabric_04 + denim_fabric, brown_leather)
 *  3) TRUE bone-segment sleeve UVs (arm->elbow->hand) eliminating ALL sleeve stretching/twisting
 *  4) Straight-leg heavily worn ULTRA-MATTE vintage jeans (rolled bottom cuff REMOVED, leg smoothly extended down to y=0.214)
 *  5) Triangle-level UV seam unwrapping so ZERO wrap streaks appear on the back of legs/sleeves/beanie
 *  6) Sculpted BootsV9.glb (centered shaft on sock axis + forward tongue/eyelets) + tucked lower OatSock (0.00mm clipping!)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const V7_PATH = path.join(ROOT, 'characters/humans/models/Bento-V7.glb');
const BOOTS_PATH = path.join(HERE, 'BootsV9.glb');
const TEX_DIR = path.join(HERE, 'textures');
const OUT_GLB = path.join(ROOT, 'characters/humans/models/Bento-V9.glb');

const { atan2, PI, hypot, max, min } = Math;

function parseGlb(buf) {
  const jsonLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.toString('utf8', 20, 20 + jsonLen));
  const binStart = 20 + jsonLen + 8;
  const binLen = buf.readUInt32LE(20 + jsonLen);
  return { json, bin: Buffer.from(buf.subarray(binStart, binStart + binLen)) };
}

function readAcc(json, bin, idx) {
  const acc = json.accessors[idx];
  const bv = json.bufferViews[acc.bufferView];
  const off = (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const comps = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[acc.type];
  const n = acc.count * comps;
  const C = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array, 5121: Uint8Array }[acc.componentType];
  return { comps, count: acc.count, componentType: acc.componentType, type: acc.type, arr: new C(bin.buffer, bin.byteOffset + off, n) };
}

function writeGlb(json, chunks) {
  const bin = Buffer.concat(chunks);
  const bp = (4 - (bin.length % 4)) % 4;
  const pbin = bp ? Buffer.concat([bin, Buffer.alloc(bp)]) : bin;
  json.buffers = [{ byteLength: pbin.length }];
  const jb = Buffer.from(JSON.stringify(json), 'utf8');
  const jp = (4 - (jb.length % 4)) % 4;
  const pjb = jp ? Buffer.concat([jb, Buffer.alloc(jp, 0x20)]) : jb;
  const h = Buffer.alloc(12);
  h.writeUInt32LE(0x46546c67, 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + pjb.length + pbin.length, 8);
  const jh = Buffer.alloc(8); jh.writeUInt32LE(pjb.length, 0); jh.writeUInt32LE(0x4e4f534a, 4);
  const bh = Buffer.alloc(8); bh.writeUInt32LE(pbin.length, 0); bh.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([h, jh, pjb, bh, pbin]);
}

function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function norm(a) { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }

// Measured exact bone positions in Bento-V7 bind pose (Three.js Y-up, +Z front)
const ARM_CHAINS = {
  L: [[-0.1662, 1.064, 0], [-0.2945, 0.874, 0], [-0.4251, 0.6674, 0.0142]],
  R: [[0.1662, 1.064, 0], [0.2945, 0.874, 0], [0.4251, 0.6674, 0.0142]],
};

function projectToArmPolyline(p, chain) {
  // Continuous smoothed centerline & parallel-transported frame across elbow bend -> ZERO elbow seam!
  const a = chain[0], b = chain[1], c = chain[2];
  const ab = sub(b, a), len0 = Math.hypot(...ab), dir0 = ab.map(v => v / len0);
  const bc = sub(c, b), len1 = Math.hypot(...bc), dir1 = bc.map(v => v / len1);

  const ap = sub(p, a), t0 = max(0, min(len0, dot(ap, dir0)));
  const p0 = [a[0] + dir0[0] * t0, a[1] + dir0[1] * t0, a[2] + dir0[2] * t0];
  const d0 = dot(sub(p, p0), sub(p, p0));

  const bp = sub(p, b), t1 = max(0, min(len1, dot(bp, dir1)));
  const p1 = [b[0] + dir1[0] * t1, b[1] + dir1[1] * t1, b[2] + dir1[2] * t1];
  const d1 = dot(sub(p, p1), sub(p, p1));

  // Signed arc position s along chain
  const s = d0 <= d1 ? t0 : len0 + t1;
  // Smooth blend across elbow zone (|s - len0| < 0.055) so tangent & frame rotate smoothly with ZERO discontinuity!
  const blend = max(0, min(1, (s - (len0 - 0.055)) / 0.110));
  const sm = blend * blend * (3 - 2 * blend);
  const dir = norm([
    dir0[0] * (1 - sm) + dir1[0] * sm,
    dir0[1] * (1 - sm) + dir1[1] * sm,
    dir0[2] * (1 - sm) + dir1[2] * sm,
  ]);
  const proj = [
    p0[0] * (1 - sm) + p1[0] * sm,
    p0[1] * (1 - sm) + p1[1] * sm,
    p0[2] * (1 - sm) + p1[2] * sm,
  ];
  // Use a single consistent reference fwd (+Z projected perpendicular to smoothed dir)
  const rad = sub(p, proj);
  const fwd = norm(sub([0, 0, 1], dir.map(v => v * dir[2])));
  const side = cross(dir, fwd);
  return { s, theta: atan2(dot(rad, side), dot(rad, fwd)) };
}

/** Recompute smooth vertex normals on a modified mesh primitive (fixes downward/inward normals after hem reshape!). */
function recomputeNormals(posArr, idxArr) {
  const n = new Float32Array(posArr.length);
  for (let i = 0; i < idxArr.length; i += 3) {
    const a = idxArr[i] * 3, b = idxArr[i + 1] * 3, c = idxArr[i + 2] * 3;
    const e1x = posArr[b] - posArr[a], e1y = posArr[b + 1] - posArr[a + 1], e1z = posArr[b + 2] - posArr[a + 2];
    const e2x = posArr[c] - posArr[a], e2y = posArr[c + 1] - posArr[a + 1], e2z = posArr[c + 2] - posArr[a + 2];
    const nx = e1y * e2z - e1z * e2y;
    const ny = e1z * e2x - e1x * e2z;
    const nz = e1x * e2y - e1y * e2x;
    n[a] += nx; n[a + 1] += ny; n[a + 2] += nz;
    n[b] += nx; n[b + 1] += ny; n[b + 2] += nz;
    n[c] += nx; n[c + 1] += ny; n[c + 2] += nz;
  }
  for (let i = 0; i < n.length; i += 3) {
    const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1;
    n[i] /= l; n[i + 1] /= l; n[i + 2] /= l;
  }
  return n;
}

/** Fix UV wrap-seam tearing on any cylindrical primitive by duplicating vertices on crossing triangles. */
function fixCylinderSeam(prim, g, bin, uPeriod, appendAttr, appendIndices, zoneOfVert = null) {
  const pos = readAcc(g, bin, prim.attributes.POSITION);
  const uv = readAcc(g, bin, prim.attributes.TEXCOORD_0);
  const idx = readAcc(g, bin, prim.indices);
  const hasNorm = prim.attributes.NORMAL != null;
  const hasJoint = prim.attributes.JOINTS_0 != null;
  const hasWeight = prim.attributes.WEIGHTS_0 != null;
  const nor = hasNorm ? readAcc(g, bin, prim.attributes.NORMAL) : null;
  const jnt = hasJoint ? readAcc(g, bin, prim.attributes.JOINTS_0) : null;
  const wgt = hasWeight ? readAcc(g, bin, prim.attributes.WEIGHTS_0) : null;

  const extraPos = [], extraUv = [], extraNor = [], extraJnt = [], extraWgt = [];
  const dupMap = new Map();
  const newIdx = new Uint32Array(idx.count);

  for (let i = 0; i < idx.count; i += 3) {
    const i0 = idx.arr[i], i1 = idx.arr[i + 1], i2 = idx.arr[i + 2];
    const z0 = zoneOfVert ? zoneOfVert[i0] : 0;
    const sameZone = !zoneOfVert || (zoneOfVert[i1] === z0 && zoneOfVert[i2] === z0);
    const period = typeof uPeriod === 'function' ? uPeriod(z0) : uPeriod;
    const half = period * 0.5;
    const u0 = uv.arr[i0 * 2], u1 = uv.arr[i1 * 2], u2 = uv.arr[i2 * 2];
    const maxU = max(u0, u1, u2), minU = min(u0, u1, u2);
    if (sameZone && maxU - minU > half) {
      const tri = [i0, i1, i2];
      for (let k = 0; k < 3; k++) {
        const vi = tri[k];
        const uu = uv.arr[vi * 2];
        if (uu < half) {
          const key = `${vi}:${period}`;
          let ni = dupMap.get(key);
          if (ni == null) {
            ni = pos.count + extraPos.length / 3;
            dupMap.set(key, ni);
            extraPos.push(pos.arr[vi * 3], pos.arr[vi * 3 + 1], pos.arr[vi * 3 + 2]);
            extraUv.push(uu + period, uv.arr[vi * 2 + 1]);
            if (nor) extraNor.push(nor.arr[vi * 3], nor.arr[vi * 3 + 1], nor.arr[vi * 3 + 2]);
            if (jnt) for (let c = 0; c < jnt.comps; c++) extraJnt.push(jnt.arr[vi * jnt.comps + c]);
            if (wgt) for (let c = 0; c < wgt.comps; c++) extraWgt.push(wgt.arr[vi * wgt.comps + c]);
          }
          newIdx[i + k] = ni;
        } else {
          newIdx[i + k] = vi;
        }
      }
    } else {
      newIdx[i] = i0; newIdx[i + 1] = i1; newIdx[i + 2] = i2;
    }
  }

  if (extraPos.length === 0) return;

  const mergeF32 = (orig, extra) => {
    const out = new Float32Array(orig.length + extra.length);
    out.set(orig, 0);
    out.set(extra, orig.length);
    return out;
  };
  const mergeTyped = (orig, extra, Ctor) => {
    const out = new Ctor(orig.length + extra.length);
    out.set(orig, 0);
    out.set(extra, orig.length);
    return out;
  };
  prim.attributes.POSITION = appendAttr(mergeF32(pos.arr, extraPos), 5126, 'VEC3', true);
  prim.attributes.TEXCOORD_0 = appendAttr(mergeF32(uv.arr, extraUv), 5126, 'VEC2');
  if (nor) prim.attributes.NORMAL = appendAttr(mergeF32(nor.arr, extraNor), 5126, 'VEC3');
  if (jnt) {
    const Ctor = jnt.componentType === 5123 ? Uint16Array : Uint8Array;
    prim.attributes.JOINTS_0 = appendAttr(mergeTyped(jnt.arr, extraJnt, Ctor), jnt.componentType, 'VEC4');
  }
  if (wgt) prim.attributes.WEIGHTS_0 = appendAttr(mergeF32(wgt.arr, extraWgt), 5126, 'VEC4');
  prim.indices = appendIndices(newIdx);
}

function main() {
  const v7 = parseGlb(fs.readFileSync(V7_PATH));
  const boots = parseGlb(fs.readFileSync(BOOTS_PATH));
  const g = v7.json;
  const binChunks = [v7.bin];
  let byteOffset = v7.bin.length;

  const pad4 = () => {
    const p = (4 - (byteOffset % 4)) % 4;
    if (p) { binChunks.push(Buffer.alloc(p)); byteOffset += p; }
  };
  const appendBuf = (buf, target) => {
    pad4();
    const viewIdx = g.bufferViews.length;
    const bv = { buffer: 0, byteOffset, byteLength: buf.length };
    if (target) bv.target = target;
    g.bufferViews.push(bv);
    binChunks.push(buf);
    byteOffset += buf.length;
    return viewIdx;
  };
  const appendAttr = (typed, componentType, type, computeMinMax = false) => {
    const comps = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[type];
    const count = typed.length / comps;
    const b = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength);
    const bvIdx = appendBuf(b, 34962);
    const acc = { bufferView: bvIdx, componentType, count, type };
    if (computeMinMax && comps === 3) {
      const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < count; i++) for (let c = 0; c < 3; c++) {
        mn[c] = min(mn[c], typed[i * 3 + c]);
        mx[c] = max(mx[c], typed[i * 3 + c]);
      }
      acc.min = mn; acc.max = mx;
    }
    const idx = g.accessors.length;
    g.accessors.push(acc);
    return idx;
  };
  const appendIndices = (u32) => {
    const b = Buffer.from(u32.buffer, u32.byteOffset, u32.byteLength);
    const bvIdx = appendBuf(b, 34963);
    const idx = g.accessors.length;
    g.accessors.push({ bufferView: bvIdx, componentType: 5125, count: u32.length, type: 'SCALAR' });
    return idx;
  };
  const appendRawFrom = (srcJson, srcBin, srcIdx, target) => {
    const acc = srcJson.accessors[srcIdx];
    const bv = srcJson.bufferViews[acc.bufferView];
    const start = (bv.byteOffset || 0) + (acc.byteOffset || 0);
    const sz = { 5121: 1, 5123: 2, 5125: 4, 5126: 4 }[acc.componentType] * { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[acc.type];
    const raw = Buffer.from(srcBin.subarray(start, start + acc.count * sz));
    const bvIdx = appendBuf(raw, target);
    const na = { bufferView: bvIdx, componentType: acc.componentType, count: acc.count, type: acc.type };
    if (acc.min) na.min = acc.min;
    if (acc.max) na.max = acc.max;
    if (acc.normalized) na.normalized = acc.normalized;
    const idx = g.accessors.length;
    g.accessors.push(na);
    return idx;
  };

  g.images = g.images || [];
  g.textures = g.textures || [];
  g.samplers = g.samplers || [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }];
  const imgCache = new Map();
  const embedPng = (file) => {
    if (imgCache.has(file)) return imgCache.get(file);
    const data = fs.readFileSync(path.join(TEX_DIR, file));
    const bvIdx = appendBuf(data);
    const imgIdx = g.images.length;
    g.images.push({ bufferView: bvIdx, mimeType: 'image/png', name: file });
    const texIdx = g.textures.length;
    g.textures.push({ sampler: 0, source: imgIdx });
    imgCache.set(file, texIdx);
    return texIdx;
  };
  const applyPbr = (mat, prefix, normalScale = 1.0, roughFactor = 1.0) => {
    // Strip legacy KHR_materials_sheen ([1,1,1] white velvet!) and KHR_materials_specular so cotton/wool stay truly matte!
    if (mat.extensions) {
      delete mat.extensions.KHR_materials_sheen;
      delete mat.extensions.KHR_materials_specular;
      if (Object.keys(mat.extensions).length === 0) delete mat.extensions;
    }
    mat.pbrMetallicRoughness = {
      baseColorFactor: [1, 1, 1, 1],
      baseColorTexture: { index: embedPng(`${prefix}_albedo.png`) },
      metallicFactor: 0.0,
      roughnessFactor: roughFactor,
      metallicRoughnessTexture: { index: embedPng(`${prefix}_mr.png`) },
    };
    mat.normalTexture = { index: embedPng(`${prefix}_normal.png`), scale: normalScale };
  };

  const REMOVE_MATS = new Set(['BootSole', 'BootLeather', 'BootTrim', 'BuckleBrass', 'BootLace', 'Bento worn denim cuff']);
  const pbrSpecs = {
    'Bento | charcoal wool': { prefix: 'beanie', nScale: 1.25, uv: 'beanie' },
    'Bento | charcoal rib turnback': { prefix: 'beanie', nScale: 1.40, uv: 'beanieCuff' },
    'Bento | oat label': { prefix: 'label', nScale: 0.85, uv: 'label' },
    'Bento black wool': { prefix: 'sweater', nScale: 1.15, uv: 'sweater' },
    'Bento charcoal rib': { prefix: 'sweater_rib', nScale: 1.30, uv: 'sweaterRib' },
    'Bento washed indigo denim': { prefix: 'denim_worn', nScale: 0.72, uv: 'denim' },
    'OatSock': { prefix: 'sock', nScale: 0.95, uv: 'sock' },
  };
  const skinJointNames = g.skins[0].joints.map(ni => g.nodes[ni].name);
  const LEFT_ARM_J = new Set(['armL', 'elbowL', 'handL'].map(n => skinJointNames.indexOf(n)));
  const RIGHT_ARM_J = new Set(['armR', 'elbowR', 'handR'].map(n => skinJointNames.indexOf(n)));

  for (const mesh of g.meshes) {
    const kept = [];
    for (const prim of mesh.primitives) {
      const mat = g.materials[prim.material];
      if (REMOVE_MATS.has(mat.name)) continue; // Remove old boots AND rolled denim cuff completely!
      const spec = pbrSpecs[mat.name];
      if (spec) {
        const pos = readAcc(g, v7.bin, prim.attributes.POSITION);
        const origYs = spec.uv === 'denim' ? new Float32Array(pos.count) : null;
        if (origYs) for (let i = 0; i < pos.count; i++) origYs[i] = pos.arr[i * 3 + 1];
        const posOut = new Float32Array(pos.arr); // copy so we can modify hem/sock cleanly!
        const uv = new Float32Array(pos.count * 2);
        const jntAcc = (spec.uv === 'sweater' || spec.uv === 'sweaterRib') ? readAcc(g, v7.bin, prim.attributes.JOINTS_0) : null;
        const wgtAcc = (spec.uv === 'sweater' || spec.uv === 'sweaterRib') ? readAcc(g, v7.bin, prim.attributes.WEIGHTS_0) : null;
        const zoneArr = (spec.uv === 'sweater' || spec.uv === 'sweaterRib') ? new Uint8Array(pos.count) : null;

        let lx0 = Infinity, lx1 = -Infinity, ly0 = Infinity, ly1 = -Infinity;
        let lblCx = 0, lblCz = 0, lblTx = 1, lblTz = 0;
        if (spec.uv === 'label') {
          for (let i = 0; i < pos.count; i++) {
            lblCx += posOut[i * 3];
            lblCz += posOut[i * 3 + 2];
            ly0 = min(ly0, posOut[i * 3 + 1]);
            ly1 = max(ly1, posOut[i * 3 + 1]);
          }
          lblCx /= pos.count;
          lblCz /= pos.count;
          // Tangent vector perpendicular to horizontal radial normal facing viewer (left -> right across label!)
          const rnLen = hypot(lblCx, lblCz) || 1;
          const nx = lblCx / rnLen, nz = lblCz / rnLen;
          // Camera at +Z looking -Z has screen-right = +X; tangent pointing left->right is (nz, -nx)
          lblTx = nz;
          lblTz = -nx;
          for (let i = 0; i < pos.count; i++) {
            const s = (posOut[i * 3] - lblCx) * lblTx + (posOut[i * 3 + 2] - lblCz) * lblTz;
            lx0 = min(lx0, s);
            lx1 = max(lx1, s);
          }
        }

        for (let i = 0; i < pos.count; i++) {
          let x = posOut[i * 3], y = posOut[i * 3 + 1], z = posOut[i * 3 + 2];

          // --- Straight-leg jeans hem reconstruction (NO rolled cuff, NO pinched cone, NO sawtooth!) ---
          if (spec.uv === 'denim' && y < 0.44) {
            const legCx = x >= 0 ? 0.1058 : -0.1058;
            const legCz = -0.0020;
            const dx = x - legCx, dz = z - legCz;
            const r = hypot(dx, dz);
            const targetRX = 0.083, targetRZ = 0.087;
            if (y < 0.270) {
              // Tuck old closed bottom cap center well up inside the leg opening
              x = legCx; z = legCz; y = 0.278;
            } else if (y < 0.2785) {
              // Flat inner hem return lip (only 1mm below outer rim -> zero sawtooth!)
              const ang = atan2(dz, dx);
              x = legCx + Math.cos(ang) * targetRX * 0.90;
              z = legCz + Math.sin(ang) * targetRZ * 0.90;
              y = 0.2335;
            } else if (y < 0.285) {
              // Crisp razor-straight bottom edge of hem
              const ang = atan2(dz, dx);
              x = legCx + Math.cos(ang) * targetRX * 0.985;
              z = legCz + Math.sin(ang) * targetRZ * 0.985;
              y = 0.232;
            } else if (y < 0.305) {
              // Main outer hem rim resting cleanly just above BootsV9 collar (y=0.224)
              const ang = atan2(dz, dx);
              x = legCx + Math.cos(ang) * targetRX;
              z = legCz + Math.sin(ang) * targetRZ;
              y = 0.234;
            } else {
              // Smooth straight-leg drop from knee (y=0.44) to hem (y=0.234)
              const tc = max(0, min(1, (0.44 - y) / (0.44 - 0.3278)));
              const newY = 0.44 - tc * (0.44 - 0.296);
              const ang = atan2(dz, dx);
              const effR = r > 1e-4 ? r : 0.08;
              const desiredR = hypot(Math.cos(ang) * targetRX, Math.sin(ang) * targetRZ);
              const blendedR = effR * (1 - tc * 0.92) + desiredR * (tc * 0.92);
              const sc = blendedR / effR;
              x = legCx + dx * sc;
              z = legCz + dz * sc;
              y = newY;
            }
            posOut[i * 3] = x;
            posOut[i * 3 + 1] = y;
            posOut[i * 3 + 2] = z;
          }

          // --- OatSock tuck: guarantee 0.00mm clipping inside BootV9 shaft/tongue/laces! ---
          if (spec.uv === 'sock' && y < 0.236) {
            const legCx = x >= 0 ? 0.1102 : -0.1102;
            const dx = x - legCx, dz = z;
            const r = hypot(dx, dz);
            const maxR = y < 0.205 ? 0.044 : 0.044 + (y - 0.205) / 0.031 * 0.016;
            if (r > maxR && r > 1e-4) {
              const s = maxR / r;
              x = legCx + dx * s;
              z = dz * s;
              posOut[i * 3] = x;
              posOut[i * 3 + 2] = z;
            }
          }

          let u = 0, v = 0;
          if (spec.uv === 'beanie') {
            // Smoothly follow slouchy beanie axis from turnback center (0, -0.034) up to exact apex (-0.0366, -0.0694)!
            const ty = max(0, min(1, (y - 1.45) / (1.695 - 1.45)));
            const cx = 0.0 * (1 - ty) + (-0.0366) * ty;
            const cz = -0.034 * (1 - ty) + (-0.0694) * ty;
            u = atan2(x - cx, z - cz) / (2 * PI) + 0.5;
            v = (y - 1.45) * 2.4;
          } else if (spec.uv === 'beanieCuff') {
            u = atan2(x + 0.0003, z + 0.0340) / (2 * PI) + 0.5;
            v = (y - 1.35) * 2.8;
          } else if (spec.uv === 'label') {
            const s = (x - lblCx) * lblTx + (z - lblCz) * lblTz;
            u = (s - lx0) / max(1e-4, lx1 - lx0);
            v = 1.0 - (y - ly0) / max(1e-4, ly1 - ly0);
          } else if (spec.uv === 'sweater' || spec.uv === 'sweaterRib') {
            let wL = 0, wR = 0;
            for (let k = 0; k < 4; k++) {
              const ji = jntAcc.arr[i * 4 + k];
              const w = wgtAcc.arr[i * 4 + k];
              if (LEFT_ARM_J.has(ji)) wL += w;
              else if (RIGHT_ARM_J.has(ji)) wR += w;
            }
            const isArmL = wL > 0.5 && wL >= wR;
            const isArmR = wR > 0.5 && wR > wL;
            if (isArmL || isArmR) {
              zoneArr[i] = isArmL ? 1 : 2;
              const chain = isArmL ? ARM_CHAINS.L : ARM_CHAINS.R;
              const { s, theta } = projectToArmPolyline([x, y, z], chain);
              u = theta / (2 * PI) + 0.5;
              v = s * (spec.uv === 'sweaterRib' ? 2.4 : 2.6);
            } else {
              zoneArr[i] = 0;
              u = (atan2(x, z) / (2 * PI) + 0.5) * (spec.uv === 'sweaterRib' ? 2.0 : 3.0);
              v = (y - 0.65) * (spec.uv === 'sweaterRib' ? 2.4 : 3.0);
            }
          } else if (spec.uv === 'denim') {
            // NON-TILED full-leg UV with smooth crotch blend (zero vertical stripe in crotch!)
            const sgn = x >= 0 ? 1 : -1;
            const crouchT = y > 0.66 ? max(0, min(1, (Math.abs(x) - 0.005) / 0.055)) : 1.0;
            const legCx = sgn * 0.1058 * crouchT;
            u = atan2(x - legCx, z - 0.008) / (2 * PI) + 0.5;
            v = max(0.004, min(0.996, (y - 0.232) / (0.783 - 0.232)));
            v = 1.0 - v;
          } else if (spec.uv === 'sock') {
            const legCx = x >= 0 ? 0.1102 : -0.1102;
            u = atan2(x - legCx, z) / (2 * PI) + 0.5;
            v = (y - 0.18) * 3.8;
          }
          uv[i * 2] = u;
          uv[i * 2 + 1] = v;
        }

        if (spec.uv === 'denim' || spec.uv === 'sock') {
          prim.attributes.POSITION = appendAttr(posOut, 5126, 'VEC3', true);
          if (spec.uv === 'denim') {
            // Drop old tucked cuff-cap triangles (origY < 0.295) -> razor-clean ZERO-sawtooth straight-leg hem!
            const idxOrig = readAcc(g, v7.bin, prim.indices).arr;
            const cleanIdx = [];
            for (let i = 0; i < idxOrig.length; i += 3) {
              const a = idxOrig[i], b = idxOrig[i + 1], c = idxOrig[i + 2];
              if (origYs[a] >= 0.295 && origYs[b] >= 0.295 && origYs[c] >= 0.295) cleanIdx.push(a, b, c);
            }
            const cleanU32 = new Uint32Array(cleanIdx);
            prim.indices = appendIndices(cleanU32);
            prim.attributes.NORMAL = appendAttr(recomputeNormals(posOut, cleanU32), 5126, 'VEC3');
          }
        }
        prim.attributes.TEXCOORD_0 = appendAttr(uv, 5126, 'VEC2');
        // Remove old vertex colors completely so our real photo-scanned PBR maps aren't darkened/tinted!
        if (prim.attributes.COLOR_0 != null) delete prim.attributes.COLOR_0;

        // Clean UV wrap-seam duplication reading from the FULL concatenated buffer!
        const fullBin = Buffer.concat(binChunks);
        if (spec.uv === 'denim' || spec.uv === 'beanie' || spec.uv === 'beanieCuff' || spec.uv === 'sock') {
          fixCylinderSeam(prim, g, fullBin, 1.0, appendAttr, appendIndices);
        } else if (spec.uv === 'sweater') {
          fixCylinderSeam(prim, g, fullBin, z => (z === 0 ? 3.0 : 1.0), appendAttr, appendIndices, zoneArr);
        } else if (spec.uv === 'sweaterRib') {
          fixCylinderSeam(prim, g, fullBin, z => (z === 0 ? 2.0 : 1.0), appendAttr, appendIndices, zoneArr);
        }

        applyPbr(mat, spec.prefix, spec.nScale, 1.0);
      }
      kept.push(prim);
    }
    mesh.primitives = kept;
  }

  // Merge BootsV9 primitives cleanly onto footL / footR joints
  const skin = g.skins[0];
  const jNames = skin.joints.map(ni => g.nodes[ni].name);
  const footL = jNames.indexOf('footL'), footR = jNames.indexOf('footR');
  const bootMatResolvers = {
    BootLeather: () => { const m = g.materials.find(x => x.name === 'BootLeather'); applyPbr(m, 'boot_leather', 1.08, 1.0); return g.materials.indexOf(m); },
    BootSole: () => { const m = g.materials.find(x => x.name === 'BootSole'); applyPbr(m, 'boot_sole', 0.95, 1.0); return g.materials.indexOf(m); },
    BootMidsole: () => { const i = g.materials.length; g.materials.push({ name: 'BootMidsole', pbrMetallicRoughness: { baseColorFactor: [0.095, 0.062, 0.042, 1], metallicFactor: 0.0, roughnessFactor: 0.62 } }); return i; },
    BootTrim: () => { const m = g.materials.find(x => x.name === 'BootTrim'); applyPbr(m, 'boot_leather', 0.85, 1.12); return g.materials.indexOf(m); },
    BootLace: () => { const m = g.materials.find(x => x.name === 'BootLace'); applyPbr(m, 'boot_lace', 1.05, 1.0); return g.materials.indexOf(m); },
    BuckleBrass: () => { const m = g.materials.find(x => x.name === 'BuckleBrass'); m.pbrMetallicRoughness = { baseColorFactor: [0.76, 0.59, 0.30, 1], metallicFactor: 0.94, roughnessFactor: 0.22 }; return g.materials.indexOf(m); },
    BootWelt: () => { const i = g.materials.length; g.materials.push({ name: 'BootWelt', pbrMetallicRoughness: { baseColorFactor: [0.14, 0.105, 0.078, 1], metallicFactor: 0.0, roughnessFactor: 0.64 } }); return i; },
    BootWeltStitch: () => { const i = g.materials.length; g.materials.push({ name: 'BootWeltStitch', pbrMetallicRoughness: { baseColorFactor: [0.74, 0.52, 0.24, 1], metallicFactor: 0.0, roughnessFactor: 0.76 } }); return i; },
  };
  const bMats = Object.fromEntries(Object.entries(bootMatResolvers).map(([k, fn]) => [k, fn()]));

  const bootPrims = [];
  for (const bm of boots.json.meshes) for (const bp of bm.primitives) {
    const mn = boots.json.materials[bp.material].name;
    const pos = readAcc(boots.json, boots.bin, bp.attributes.POSITION);
    const jnts = new Uint8Array(pos.count * 4), wgts = new Float32Array(pos.count * 4);
    for (let i = 0; i < pos.count; i++) {
      jnts[i * 4] = pos.arr[i * 3] < 0 ? footL : footR;
      wgts[i * 4] = 1.0;
    }
    bootPrims.push({
      material: bMats[mn],
      attributes: {
        POSITION: appendRawFrom(boots.json, boots.bin, bp.attributes.POSITION, 34962),
        NORMAL: appendRawFrom(boots.json, boots.bin, bp.attributes.NORMAL, 34962),
        TEXCOORD_0: appendRawFrom(boots.json, boots.bin, bp.attributes.TEXCOORD_0, 34962),
        JOINTS_0: appendAttr(jnts, 5121, 'VEC4'),
        WEIGHTS_0: appendAttr(wgts, 5126, 'VEC4'),
      },
      indices: appendRawFrom(boots.json, boots.bin, bp.indices, 34963),
    });
  }

  const bootsMeshIdx = g.meshes.length;
  g.meshes.push({ name: 'BootsV9 | Goodyear welt lug sole', primitives: bootPrims });
  const bootsNodeIdx = g.nodes.length;
  g.nodes.push({ name: 'BootsV9', mesh: bootsMeshIdx, skin: 0 });
  const parent = g.nodes.find(n => n.children?.some(c => g.nodes[c].mesh != null));
  if (parent) parent.children.push(bootsNodeIdx);
  else g.scenes[0].nodes.push(bootsNodeIdx);

  const out = writeGlb(g, binChunks);
  fs.writeFileSync(OUT_GLB, out);
  console.log(`Assembled ${OUT_GLB} (${(out.length / 1e6).toFixed(2)} MB) | images=${g.images.length} | textures=${g.textures.length}`);
}

main();
