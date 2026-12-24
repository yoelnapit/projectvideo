/**
 * Zero-dependency Poly Haven CC0 asset discovery & downloader for ProjectVideo.
 * All Poly Haven assets are CC0 (public domain, safe for commercial social media use).
 * Automatically records exact asset ID, URL, license, and SHA-256 in `assets/SOURCES.json`.
 *
 * Usage:
 *   node kit/tools/fetch-polyhaven.mjs search <query> [--type models|textures|hdris] [--limit 8]
 *   node kit/tools/fetch-polyhaven.mjs texture <asset_id> [--res 1k|2k] [--out <dir>]
 *   node kit/tools/fetch-polyhaven.mjs hdri <asset_id> [--res 1k|2k] [--out <dir>]
 *   node kit/tools/fetch-polyhaven.mjs model <asset_id> [--res 1k|2k] [--out <dir>]
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const API = 'https://api.polyhaven.com';
const SOURCES_PATH = path.join(ROOT, 'assets', 'SOURCES.json');
const HEADERS = { 'User-Agent': 'ProjectVideo-AssetFetcher/1.0 (https://polyhaven.com CC0 consumer)' };

async function getJson(url) {
  const res = await fetch(url, { headers: HEADERS });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

async function downloadFile(url, dest) {
  const res = await fetch(url, { headers: HEADERS });
  if (!res.ok) throw new Error(`HTTP ${res.status} downloading ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, buf);
  return { bytes: buf.length, sha256: crypto.createHash('sha256').update(buf).digest('hex') };
}

function recordSource(entry) {
  fs.mkdirSync(path.dirname(SOURCES_PATH), { recursive: true });
  const existing = fs.existsSync(SOURCES_PATH) ? JSON.parse(fs.readFileSync(SOURCES_PATH, 'utf8')) : { schema: 1, assets: {} };
  existing.assets[entry.key] = { ...entry, license: 'CC0', source: `https://polyhaven.com/a/${entry.id}` };
  fs.writeFileSync(SOURCES_PATH, JSON.stringify(existing, null, 2) + '\n');
}

function parseFlag(args, name, fallback) {
  const idx = args.indexOf(name);
  return idx >= 0 ? args[idx + 1] : fallback;
}

const args = process.argv.slice(2);
const cmd = args[0];
const target = args[1];
if (!cmd || !target) {
  console.error('Usage: node kit/tools/fetch-polyhaven.mjs <search|texture|hdri|model> <query_or_id> [--type ...] [--res 1k]');
  process.exit(2);
}

if (cmd === 'search') {
  const type = parseFlag(args, '--type', 'textures');
  const limit = Number(parseFlag(args, '--limit', '10'));
  const data = await getJson(`${API}/assets?t=${encodeURIComponent(type)}`);
  const q = target.toLowerCase().split(/\s+/).filter(Boolean);
  const hits = Object.entries(data)
    .map(([id, meta]) => {
      const hay = `${id} ${meta.name || ''} ${(meta.categories || []).join(' ')} ${(meta.tags || []).join(' ')}`.toLowerCase();
      const score = q.reduce((s, tok) => s + (hay.includes(tok) ? 1 : 0), 0);
      return { id, name: meta.name, cats: (meta.categories || []).slice(0, 3), dl: meta.download_count || 0, score };
    })
    .filter(x => x.score === q.length)
    .sort((a, b) => b.dl - a.dl)
    .slice(0, limit);
  console.log(`Found ${hits.length} CC0 ${type} matching "${target}":`);
  for (const h of hits) {
    console.log(`  ${h.id.padEnd(28)} ${h.name}  [${h.cats.join(', ')}]`);
  }
} else if (cmd === 'texture') {
  const res = parseFlag(args, '--res', '1k');
  const outDir = path.resolve(parseFlag(args, '--out', path.join(ROOT, 'assets', 'textures', 'polyhaven', target)));
  const files = await getJson(`${API}/files/${encodeURIComponent(target)}`);
  const downloaded = [];
  for (const [slot, outName] of [['Diffuse', 'albedo.jpg'], ['Rough', 'rough.jpg'], ['nor_gl', 'normal.png']]) {
    const entry = files[slot]?.[res]?.png || files[slot]?.[res]?.jpg;
    if (!entry?.url) continue;
    const ext = entry.url.toLowerCase().endsWith('.png') ? '.png' : '.jpg';
    const dest = path.join(outDir, outName.replace(/\.(jpg|png)$/, ext));
    const info = await downloadFile(entry.url, dest);
    downloaded.push({ slot, file: path.relative(ROOT, dest), bytes: info.bytes, sha256: info.sha256 });
  }
  if (!downloaded.length) throw new Error(`No ${res} texture maps found for '${target}'`);
  recordSource({ key: `texture:${target}:${res}`, id: target, type: 'texture', res, files: downloaded });
  console.log(`[OK] Downloaded CC0 texture '${target}' (${res}): ${downloaded.map(d => `${d.slot}=${(d.bytes / 1024).toFixed(0)}KB`).join(', ')}`);
} else if (cmd === 'hdri') {
  const res = parseFlag(args, '--res', '1k');
  const outDir = path.resolve(parseFlag(args, '--out', path.join(ROOT, 'assets', 'hdris')));
  const files = await getJson(`${API}/files/${encodeURIComponent(target)}`);
  const entry = files.hdri?.[res]?.hdr;
  if (!entry?.url) throw new Error(`No ${res} HDR found for '${target}'`);
  const dest = path.join(outDir, `${target}_${res}.hdr`);
  const info = await downloadFile(entry.url, dest);
  recordSource({ key: `hdri:${target}:${res}`, id: target, type: 'hdri', res, files: [{ file: path.relative(ROOT, dest), ...info }] });
  console.log(`[OK] Downloaded CC0 HDRI '${target}' (${res}): ${(info.bytes / 1e6).toFixed(2)} MB -> ${dest}`);
} else if (cmd === 'model') {
  const res = parseFlag(args, '--res', '1k');
  const outDir = path.resolve(parseFlag(args, '--out', path.join(ROOT, 'assets', 'models', target)));
  const files = await getJson(`${API}/files/${encodeURIComponent(target)}`);
  const gltfEntry = files.gltf?.[res]?.gltf;
  if (!gltfEntry?.url) throw new Error(`No ${res} glTF model found for '${target}'`);
  const downloaded = [];
  const mainDest = path.join(outDir, `${target}.gltf`);
  downloaded.push({ file: path.relative(ROOT, mainDest), ...(await downloadFile(gltfEntry.url, mainDest)) });
  for (const [relPath, inc] of Object.entries(gltfEntry.include || {})) {
    const dest = path.join(outDir, relPath);
    downloaded.push({ file: path.relative(ROOT, dest), ...(await downloadFile(inc.url, dest)) });
  }
  recordSource({ key: `model:${target}:${res}`, id: target, type: 'model', res, files: downloaded });
  const totalMB = downloaded.reduce((s, d) => s + d.bytes, 0) / 1e6;
  console.log(`[OK] Downloaded CC0 model '${target}' (${res}): ${downloaded.length} files (${totalMB.toFixed(2)} MB) -> ${outDir}`);
} else {
  throw new Error(`Unknown command: ${cmd}`);
}
