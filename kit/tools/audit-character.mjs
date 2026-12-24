/**
 * Fast zero-dependency glTF/GLB character quality & hygiene auditor.
 * Usage: node kit/tools/audit-character.mjs <model.glb> [more.glb...] [--strict] [--json]
 *
 * Catches recurring production defects before promoting a model:
 *  - Unreferenced bufferViews (dead bytes) & unused materials
 *  - extensionsUsed mismatch vs material extensions
 *  - Suspicious white KHR_materials_sheen ([1,1,1]) on matte garments/hair
 *  - Missing vertex TANGENT (VEC4) on normal-mapped primitives with UV
 *  - Heavy single primitives (>150k tris) & missing asset.extras metadata
 *  - Missing standard 17-bone hierarchy or Blink/Smile morph targets
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const PET_FILES = new Set(['Miso.glb', 'Biscuit.glb', 'Frost.glb', 'Rani-v4.glb']);
const REQUIRED_BONES = [
  'hips', 'spine', 'head', 'browL', 'browR',
  'armL', 'elbowL', 'handL', 'armR', 'elbowR', 'handR',
  'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR',
];
const REQUIRED_MORPHS = ['Blink', 'Smile'];

export function auditCharacter(filePath, { pet = false } = {}) {
  const isPet = pet || PET_FILES.has(path.basename(filePath));
  const buf = fs.readFileSync(filePath);
  if (buf.length < 28 || buf.readUInt32LE(0) !== 0x46546c67) {
    return { file: filePath, errors: ['Not a valid binary GLB'], warnings: [] };
  }
  const jl = buf.readUInt32LE(12);
  const g = JSON.parse(buf.subarray(20, 20 + jl).toString('utf8'));
  const errors = [];
  const warnings = [];

  // 1) Dead bufferViews (including sparse accessor indices/values)
  const usedBV = new Set();
  for (const a of g.accessors || []) {
    if (a.bufferView != null) usedBV.add(a.bufferView);
    if (a.sparse?.indices?.bufferView != null) usedBV.add(a.sparse.indices.bufferView);
    if (a.sparse?.values?.bufferView != null) usedBV.add(a.sparse.values.bufferView);
  }
  for (const im of g.images || []) if (im.bufferView != null) usedBV.add(im.bufferView);
  for (const s of g.skins || []) if (s.inverseBindMatrices != null && g.accessors[s.inverseBindMatrices]?.bufferView != null) usedBV.add(g.accessors[s.inverseBindMatrices].bufferView);
  let deadBVs = 0, deadBytes = 0;
  for (let i = 0; i < (g.bufferViews || []).length; i++) {
    if (!usedBV.has(i)) { deadBVs++; deadBytes += g.bufferViews[i].byteLength || 0; }
  }
  if (deadBVs > 0) warnings.push(`${deadBVs} unreferenced bufferViews (${(deadBytes / 1e6).toFixed(2)} MB dead bytes)`);

  // 2) Geometry stats, unused materials, missing TANGENT, attribute/morph count integrity
  const usedMats = new Set();
  const matExtsUsed = new Set();
  const missingTangents = [];
  const heavyPrims = [];
  let totalVerts = 0, totalTris = 0;
  const morphNames = new Set();

  for (const m of g.meshes || []) {
    for (const n of m.extras?.targetNames || []) morphNames.add(n);
    for (const p of m.primitives || []) {
      if (p.material != null) usedMats.add(p.material);
      const mat = p.material != null ? g.materials[p.material] : null;
      const mn = mat?.name || '(unnamed)';
      const posAcc = g.accessors[p.attributes?.POSITION];
      if (!posAcc) { errors.push(`Missing POSITION on ${mn}`); continue; }
      const vCount = posAcc.count;
      const idxAcc = p.indices != null ? g.accessors[p.indices] : null;
      const tris = Math.round((idxAcc ? idxAcc.count : vCount) / 3);
      totalVerts += vCount;
      totalTris += tris;
      if (tris > 150000) heavyPrims.push(`${mn} (${tris} tris)`);

      for (const [k, ai] of Object.entries(p.attributes)) {
        if (g.accessors[ai]?.count !== vCount) errors.push(`Attribute count mismatch on ${mn}/${k}`);
      }
      for (const t of p.targets || []) {
        for (const [k, ai] of Object.entries(t)) {
          if (g.accessors[ai]?.count !== vCount) errors.push(`Morph count mismatch on ${mn}/${k}`);
        }
      }
      if (mat?.normalTexture && p.attributes.TEXCOORD_0 != null && p.attributes.TANGENT == null) {
        missingTangents.push(mn);
      }
    }
  }
  if (heavyPrims.length) warnings.push(`Heavy primitives (>150k tris): ${heavyPrims.join(', ')}`);
  if (missingTangents.length) warnings.push(`Missing TANGENT on ${missingTangents.length} normal-mapped primitives: ${[...new Set(missingTangents)].slice(0, 6).join(', ')}${missingTangents.length > 6 ? '...' : ''}`);

  const deadMats = (g.materials || []).filter((_, i) => !usedMats.has(i)).map(m => m.name);
  if (deadMats.length) warnings.push(`${deadMats.length} unused materials: ${deadMats.join(', ')}`);

  // 3) Check extensionsUsed & suspicious white sheen on matte fabrics/hair
  const declaredExt = new Set(g.extensionsUsed || []);
  for (const i of usedMats) {
    const m = g.materials[i];
    if (!m.extensions) continue;
    for (const ext of Object.keys(m.extensions)) {
      matExtsUsed.add(ext);
      if (!declaredExt.has(ext)) warnings.push(`Extension ${ext} used on '${m.name}' but missing from header extensionsUsed`);
    }
    const sheen = m.extensions.KHR_materials_sheen?.sheenColorFactor;
    if (sheen && sheen[0] > 0.85 && sheen[1] > 0.85 && sheen[2] > 0.85 && /denim|wool|cotton|sock|hair|canvas|beanie|sweater/i.test(m.name)) {
      warnings.push(`Suspicious near-white KHR_materials_sheen on matte material '${m.name}'`);
    }
  }
  for (const ext of declaredExt) {
    if (!matExtsUsed.has(ext)) warnings.push(`Declared extensionsUsed '${ext}' is not referenced by any used material`);
  }

  // 4) Required 17-bone hierarchy & Blink/Smile morphs (human rigs only)
  const jointNames = (g.skins?.[0]?.joints || []).map(ni => g.nodes[ni]?.name).filter(Boolean);
  if (!isPet) {
    const missingBones = REQUIRED_BONES.filter(b => !jointNames.includes(b));
    if (missingBones.length) errors.push(`Missing required bones: ${missingBones.join(', ')}`);
    const missingMorphs = REQUIRED_MORPHS.filter(m => !morphNames.has(m));
    if (missingMorphs.length) errors.push(`Missing required morphs: ${missingMorphs.join(', ')}`);
  } else if (jointNames.length === 0) {
    errors.push('Pet GLB has zero skin joints');
  }

  // 5) Metadata check
  if (!g.asset?.extras?.name || !g.asset?.extras?.version) {
    warnings.push('Missing asset.extras.name / asset.extras.version metadata');
  }

  // 6) Image payload size
  let imgBytes = 0;
  for (const im of g.images || []) {
    if (im.bufferView != null) imgBytes += g.bufferViews[im.bufferView]?.byteLength || 0;
  }

  return {
    file: path.basename(filePath),
    sizeMB: +(buf.length / 1e6).toFixed(2),
    verts: totalVerts,
    tris: totalTris,
    bones: jointNames.length,
    morphs: morphNames.size,
    images: (g.images || []).length,
    imageMB: +(imgBytes / 1e6).toFixed(2),
    deadBVs,
    deadMats: deadMats.length,
    missingTangents: missingTangents.length,
    extras: g.asset?.extras || null,
    errors,
    warnings,
  };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  const args = process.argv.slice(2);
  const strict = args.includes('--strict');
  const asJson = args.includes('--json');
  const pet = args.includes('--pet');
  const files = args.filter(a => !a.startsWith('--'));
  if (!files.length) {
    console.error('Usage: node kit/tools/audit-character.mjs <model.glb> [more.glb...] [--strict] [--json] [--pet]');
    process.exit(2);
  }

  const results = files.map(f => auditCharacter(f, { pet }));
  if (asJson) {
    console.log(JSON.stringify(results, null, 2));
  } else {
    for (const r of results) {
      const status = r.errors.length ? 'FAIL' : r.warnings.length ? 'WARN' : 'PASS';
      console.log(`[${status}] ${r.file} — ${r.sizeMB} MB | ${r.tris} tris | ${r.bones} bones | ${r.morphs} morphs | ${r.images} imgs (${r.imageMB} MB) | deadBVs=${r.deadBVs} deadMats=${r.deadMats} missTan=${r.missingTangents}`);
      for (const e of r.errors) console.log(`  ERROR: ${e}`);
      for (const w of r.warnings) console.log(`  WARN:  ${w}`);
    }
  }

  const failed = results.some(r => r.errors.length > 0 || (strict && r.warnings.length > 0));
  if (failed) process.exit(1);
}
