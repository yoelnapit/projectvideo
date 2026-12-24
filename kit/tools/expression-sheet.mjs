/**
 * Generates a labeled contact sheet JPG of Neutral + every morph target in a character GLB.
 * Usage: node kit/tools/expression-sheet.mjs <model.glb> [out.jpg] [--weight 1] [--tile 280]
 */
import fs from 'node:fs';
import path from 'node:path';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ENGINE_DIR = path.resolve(HERE, '../engine');
const RUNTIME_THREE = path.resolve(HERE, '../../.cache/videoai/runtime/three.module.js');

const args = process.argv.slice(2);
const wIdx = args.indexOf('--weight');
const tIdx = args.indexOf('--tile');
const morphWeight = wIdx >= 0 ? Number(args[wIdx + 1]) : 1.0;
const tileSize = tIdx >= 0 ? Number(args[tIdx + 1]) : 280;
const posArgs = args.filter((a, i) => !a.startsWith('--') && (wIdx < 0 || i !== wIdx + 1) && (tIdx < 0 || i !== tIdx + 1));

if (!posArgs.length) {
  console.error('Usage: node kit/tools/expression-sheet.mjs <model.glb> [out.jpg] [--weight 1] [--tile 280]');
  process.exit(2);
}

const modelPath = path.resolve(posArgs[0]);
const baseName = path.basename(modelPath, '.glb');
const outPath = path.resolve(posArgs[1] || path.join(path.dirname(modelPath), '..', 'sheets', `${baseName}-expressions.jpg`));
fs.mkdirSync(path.dirname(outPath), { recursive: true });

const require = createRequire(import.meta.url);
const bundled = path.join(path.dirname(path.dirname(process.execPath)), 'node_modules', 'playwright');
const runtime = path.join(homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const { chromium } = require(process.env.VIDEOAI_PLAYWRIGHT || [bundled, runtime].find(p => fs.existsSync(p)) || 'playwright');
const chrome = path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Google', 'Chrome', 'Application', 'chrome.exe');
const executablePath = process.env.VIDEOAI_CHROME || (process.platform === 'win32' && fs.existsSync(chrome) ? chrome : undefined);
const software = process.env.VIDEOAI_SOFTWARE === '1';

const HTML = `<!doctype html><html><body style="margin:0;background:#222"><script type="module">
import * as T from '/engine/lib/three.module.js';
import { GLTFLoader } from '/engine/lib/GLTFLoader.js';
import { TIREDFOLKS_LIGHT_PRESETS } from '/engine/tiredfolks-presets.js';

window.renderSheet = async (opts) => {
  const { tile, weight, label } = opts;
  const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(tile, tile, false);
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  const preset = TIREDFOLKS_LIGHT_PRESETS.overcastMorning;
  renderer.toneMappingExposure = preset.exposure;

  const scene = new T.Scene();
  scene.background = new T.Color('#8e969c');

  const hemi = new T.HemisphereLight(preset.hemi.sky, preset.hemi.ground, preset.hemi.intensity);
  const key = new T.DirectionalLight(preset.key.color, preset.key.intensity);
  key.position.set(...preset.key.position);
  const fill = new T.DirectionalLight(preset.fill.color, preset.fill.intensity);
  fill.position.set(...preset.fill.position);
  const rim = new T.DirectionalLight(preset.rim.color, preset.rim.intensity);
  rim.position.set(...preset.rim.position);
  scene.add(hemi, key, fill, rim);

  const gltf = await new GLTFLoader().loadAsync('/model.glb');
  const root = gltf.scene;
  scene.add(root);
  root.updateMatrixWorld(true);

  const morphMeshes = [];
  const morphSet = new Set();
  let headBone = null;
  root.traverse((o) => {
    if ((o.isBone || o.type === 'Bone') && o.name === 'head') headBone = o;
    if (o.isMesh && o.morphTargetDictionary && o.morphTargetInfluences) {
      morphMeshes.push(o);
      for (const name of Object.keys(o.morphTargetDictionary)) morphSet.add(name);
    }
  });
  const morphNames = ['Neutral', ...[...morphSet].sort()];

  const box = new T.Box3().setFromObject(root);
  const totalH = box.max.y - box.min.y;
  const headPos = new T.Vector3();
  if (headBone) headBone.getWorldPosition(headPos);
  else headPos.set((box.min.x + box.max.x) / 2, box.min.y + totalH * 0.72, 0);

  const target = new T.Vector3(headPos.x, headPos.y + totalH * 0.10, headPos.z + 0.04);
  const cam = new T.PerspectiveCamera(28, 1, 0.05, 50);
  const dist = Math.max(0.72, totalH * 0.62);
  cam.position.set(target.x + 0.06, target.y + 0.04, target.z + dist);
  cam.lookAt(target);

  const cols = 4;
  const rows = Math.ceil(morphNames.length / cols);
  const pad = 8;
  const headerH = 44;
  const sheet = document.createElement('canvas');
  sheet.width = cols * tile + (cols + 1) * pad;
  sheet.height = headerH + rows * tile + (rows + 1) * pad;
  const ctx = sheet.getContext('2d');
  ctx.fillStyle = '#181c22';
  ctx.fillRect(0, 0, sheet.width, sheet.height);
  ctx.fillStyle = '#f2f4f8';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(label + '  —  ' + (morphNames.length - 1) + ' morphs (weight=' + weight + ')', pad + 4, 29);

  for (let i = 0; i < morphNames.length; i++) {
    const name = morphNames[i];
    for (const m of morphMeshes) {
      m.morphTargetInfluences.fill(0);
      if (name !== 'Neutral' && m.morphTargetDictionary[name] != null) {
        m.morphTargetInfluences[m.morphTargetDictionary[name]] = weight;
      }
    }
    renderer.render(scene, cam);
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = pad + col * (tile + pad);
    const y = headerH + pad + row * (tile + pad);
    ctx.drawImage(renderer.domElement, x, y, tile, tile);

    ctx.fillStyle = 'rgba(15, 19, 26, 0.78)';
    ctx.fillRect(x, y + tile - 28, tile, 28);
    ctx.fillStyle = name === 'Neutral' ? '#9ed0ff' : '#ffffff';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(name, x + 8, y + tile - 9);
  }

  return { dataUrl: sheet.toDataURL('image/jpeg', 0.92), morphs: morphNames.slice(1) };
};
window.ready = true;
</script></body></html>`;

const MIME = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary' };
const server = createServer((req, res) => {
  const urlPath = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
  if (urlPath === '/' || urlPath === '/index.html') {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(HTML);
    return;
  }
  if (urlPath === '/model.glb') {
    res.setHeader('Content-Type', 'model/gltf-binary');
    fs.createReadStream(modelPath).pipe(res);
    return;
  }
  if (urlPath === '/favicon.ico') { res.writeHead(204).end(); return; }
  if (urlPath === '/.cache/videoai/runtime/three.module.js' || urlPath === '/engine/lib/three.module.js') {
    res.setHeader('Content-Type', 'text/javascript');
    fs.createReadStream(RUNTIME_THREE).pipe(res);
    return;
  }
  if (urlPath.startsWith('/engine/')) {
    const file = path.resolve(ENGINE_DIR, '.' + urlPath.slice('/engine'.length));
    if (!file.startsWith(ENGINE_DIR) || !fs.existsSync(file)) { console.error('404', urlPath); res.writeHead(404).end(); return; }
    res.setHeader('Content-Type', MIME[path.extname(file)] || 'application/octet-stream');
    fs.createReadStream(file).pipe(res);
    return;
  }
  console.error('404', urlPath);
  res.writeHead(404).end();
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));

let browser;
try {
  browser = await chromium.launch({
    executablePath,
    args: software ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--enable-gpu'],
  });
  const page = await browser.newPage({ viewport: { width: 640, height: 640 } });
  const errs = [];
  page.on('pageerror', (e) => { errs.push(e.message); console.error('PAGEERROR:', e.message); });
  page.on('console', (m) => { if (m.type() === 'error') { errs.push(m.text()); console.error('CONSOLE:', m.text()); } });
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
  await page.waitForFunction(() => window.ready, null, { timeout: 15000 }).catch((e) => {
    throw new Error(`${e.message}${errs.length ? ' | ' + errs.join(' ; ') : ''}`);
  });
  const res = await page.evaluate((opts) => window.renderSheet(opts), {
    tile: tileSize,
    weight: morphWeight,
    label: path.basename(modelPath),
  });
  const buf = Buffer.from(res.dataUrl.replace(/^data:image\/jpeg;base64,/, ''), 'base64');
  fs.writeFileSync(outPath, buf);
  console.log(`[OK] ${outPath} (${(buf.length / 1024).toFixed(1)} KB, ${res.morphs.length} morphs: ${res.morphs.join(', ')})`);
} finally {
  if (browser) await browser.close();
  server.close();
}
