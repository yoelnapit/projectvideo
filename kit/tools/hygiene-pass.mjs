/**
 * Deterministic GLB hygiene & compaction pass for ProjectVideo cast models.
 * Backs up originals before modifying, strips suspicious near-white KHR_materials_sheen
 * on matte hair/garment materials, populates missing asset.extras metadata, and runs
 * compactGlbBuffer() to drop orphaned accessors, bufferViews, and unused materials.
 *
 * Usage:
 *   node kit/tools/hygiene-pass.mjs <model.glb> [more.glb...] [--backup <dir>]
 */
import fs from 'node:fs';
import path from 'node:path';
import { compactGlbBuffer } from './compact-glb.mjs';

const SHEEN_MAT_RE = /denim|wool|cotton|sock|hair|canvas|beanie|sweater/i;

const args = process.argv.slice(2);
const bIdx = args.indexOf('--backup');
const backupDir = path.resolve(bIdx >= 0 ? args[bIdx + 1] : '.cache/model-backups');
const files = args.filter((a, i) => !a.startsWith('--') && (bIdx < 0 || i !== bIdx + 1));

if (!files.length) {
  console.error('Usage: node kit/tools/hygiene-pass.mjs <model.glb> [more.glb...] [--backup <dir>]');
  process.exit(2);
}

fs.mkdirSync(backupDir, { recursive: true });

for (const fileArg of files) {
  const fullPath = path.resolve(fileArg);
  const base = path.basename(fullPath);
  const orig = fs.readFileSync(fullPath);
  const bakPath = path.join(backupDir, base);
  if (!fs.existsSync(bakPath)) fs.writeFileSync(bakPath, orig);

  const jl = orig.readUInt32LE(12);
  const g = JSON.parse(orig.subarray(20, 20 + jl).toString('utf8'));
  const bl = orig.readUInt32LE(20 + jl);
  const bin = orig.subarray(28 + jl, 28 + jl + bl);

  const strippedSheen = [];
  for (const m of g.materials || []) {
    const sheen = m.extensions?.KHR_materials_sheen?.sheenColorFactor;
    if (sheen && sheen[0] > 0.85 && sheen[1] > 0.85 && sheen[2] > 0.85 && SHEEN_MAT_RE.test(m.name || '')) {
      delete m.extensions.KHR_materials_sheen;
      if (!Object.keys(m.extensions).length) delete m.extensions;
      strippedSheen.push(m.name);
    }
  }

  g.asset = g.asset || { version: '2.0' };
  const extras = { ...(g.asset.extras || {}) };
  const modelName = base.replace(/\.glb$/i, '');
  const verMatch = modelName.match(/-(V\d+|[\d.]+)$/i);
  const jointCount = (g.skins?.[0]?.joints || []).length;
  const morphSet = new Set();
  for (const m of g.meshes || []) for (const n of m.extras?.targetNames || []) morphSet.add(n);
  if (!extras.name) extras.name = modelName.replace(/-(V\d+|[\d.]+)$/i, '');
  if (!extras.version) extras.version = verMatch ? verMatch[1] : 'V1';
  if (!extras.rig) extras.rig = `${jointCount}-bones`;
  if (!extras.morphs) extras.morphs = morphSet.size;
  if (!extras.channel) extras.channel = 'tiredfolks';
  extras.hygienePass = true;
  g.asset.extras = extras;

  let jb = Buffer.from(JSON.stringify(g), 'utf8');
  const jPad = (4 - (jb.length % 4)) % 4;
  if (jPad) jb = Buffer.concat([jb, Buffer.alloc(jPad, 0x20)]);
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(28 + jb.length + bin.length, 8);
  const jh = Buffer.alloc(8); jh.writeUInt32LE(jb.length, 0); jh.writeUInt32LE(0x4e4f534a, 4);
  const bh = Buffer.alloc(8); bh.writeUInt32LE(bin.length, 0); bh.writeUInt32LE(0x004e4942, 4);

  const rebuilt = Buffer.concat([header, jh, jb, bh, bin]);
  const { output, stats } = compactGlbBuffer(rebuilt);
  fs.writeFileSync(fullPath, output);

  console.log(
    `[OK] ${base}: ${(orig.length / 1e6).toFixed(2)} MB -> ${(output.length / 1e6).toFixed(2)} MB` +
    ` | deadBVsRemoved=${stats.deadBVsRemoved} | deadMatsRemoved=${stats.deadMatsRemoved}` +
    ` | sheenStripped=[${strippedSheen.join(', ')}] | extras=${extras.name}/${extras.version}`
  );
}
