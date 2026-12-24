/**
 * Automated hand-pose & contact articulation regression sheet for 47-bone human GLBs.
 * Drives raniDriver() through every HAND_PRESETS pose, renders a labeled contact sheet JPG,
 * and asserts non-NaN transforms + genuine finger curl response on native 47-bone rigs.
 *
 * Usage: node kit/tools/pose-audit.mjs <model.glb> [out.jpg] [--tile 280]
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
const tIdx = args.indexOf('--tile');
const tileSize = tIdx >= 0 ? Number(args[tIdx + 1]) : 280;
const posArgs = args.filter((a, i) => !a.startsWith('--') && (tIdx < 0 || i !== tIdx + 1));

if (!posArgs.length) {
  console.error('Usage: node kit/tools/pose-audit.mjs <model.glb> [out.jpg] [--tile 280]');
  process.exit(2);
}

const modelPath = path.resolve(posArgs[0]);
const baseName = path.basename(modelPath, '.glb');
const outPath = path.resolve(posArgs[1] || path.join(path.dirname(modelPath), '..', 'sheets', `${baseName}-hand-poses.jpg`));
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
import { loadActor } from '/engine/glb-actor.js';
import { raniDriver } from '/engine/rani-motion.js';
import { TIREDFOLKS_LIGHT_PRESETS, HAND_PRESETS } from '/engine/tiredfolks-presets.js';

window.renderPoseSheet = async ({ tile, label }) => {
  const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(tile, tile, false);
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  const preset = TIREDFOLKS_LIGHT_PRESETS.overcastMorning;
  renderer.toneMappingExposure = preset.exposure;

  const scene = new T.Scene();
  scene.background = new T.Color('#8a9299');
  scene.add(new T.HemisphereLight(preset.hemi.sky, preset.hemi.ground, preset.hemi.intensity));
  const key = new T.DirectionalLight(preset.key.color, preset.key.intensity);
  key.position.set(...preset.key.position);
  const fill = new T.DirectionalLight(preset.fill.color, preset.fill.intensity);
  fill.position.set(...preset.fill.position);
  const rim = new T.DirectionalLight(preset.rim.color, preset.rim.intensity);
  rim.position.set(...preset.rim.position);
  scene.add(key, fill, rim);

  const actor = await loadActor(scene, '/model.glb');
  const drive = raniDriver(actor);
  const jointCount = Object.keys(actor.bones).length;
  const fingerBones = Object.keys(actor.bones).filter(n => /thumb|index|middle|ring|pinky|little/i.test(n));

  const names = Object.keys(HAND_PRESETS);
  const cols = 4;
  const rows = Math.ceil(names.length / cols);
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
  ctx.fillText(label + '  —  HAND_PRESETS (' + jointCount + ' bones, ' + fingerBones.length + ' finger joints)', pad + 4, 29);

  const cam = new T.PerspectiveCamera(30, 1, 0.03, 40);
  const metrics = [];
  const errors = [];

  for (let i = 0; i < names.length; i++) {
    const name = names[i];
    const fingers = HAND_PRESETS[name];
    drive({
      arms: {
        R: { raise: 0.72, out: 0.16, bend: 0.85, turn: -0.35, wave: 0.0, pitch: 0.0, fingers },
        L: { raise: 0.18, out: 0.12, bend: 0.15, turn: 0.0, wave: 0.0, pitch: 0.0, fingers: HAND_PRESETS.relaxed },
      },
    });
    actor.root.updateMatrixWorld(true);

    const handR = actor.bones.handR;
    const hPos = new T.Vector3();
    handR.getWorldPosition(hPos);
    if (!Number.isFinite(hPos.x) || !Number.isFinite(hPos.y) || !Number.isFinite(hPos.z)) {
      errors.push('NaN handR position on preset ' + name);
    }

    // Measure average rotation delta across right-hand finger bones
    let curlSum = 0, curlN = 0;
    for (const fn of fingerBones) {
      if (!/R/i.test(fn)) continue;
      const b = actor.bones[fn];
      if (!b) continue;
      const q = b.quaternion;
      curlSum += 2 * Math.acos(Math.min(1, Math.abs(q.w)));
      curlN++;
    }
    metrics.push({ preset: name, avgFingerRad: curlN ? +(curlSum / curlN).toFixed(3) : 0, handPos: hPos.toArray().map(v => +v.toFixed(3)) });

    // Frame tight on right hand from front-outer 3/4 angle
    const target = new T.Vector3(hPos.x - 0.01, hPos.y - 0.035, hPos.z + 0.01);
    cam.position.set(target.x - 0.24, target.y + 0.10, target.z + 0.30);
    cam.lookAt(target);
    renderer.render(scene, cam);

    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = pad + col * (tile + pad);
    const y = headerH + pad + row * (tile + pad);
    ctx.drawImage(renderer.domElement, x, y, tile, tile);

    ctx.fillStyle = 'rgba(15, 19, 26, 0.80)';
    ctx.fillRect(x, y + tile - 28, tile, 28);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(name + '  (' + (curlN ? (curlSum / curlN).toFixed(2) : '0') + ' rad)', x + 8, y + tile - 9);
  }

  // Verify fingers genuinely articulate between open and fist
  const openM = metrics.find(m => m.preset === 'open');
  const fistM = metrics.find(m => m.preset === 'fist');
  if (fingerBones.length >= 10 && openM && fistM && Math.abs(fistM.avgFingerRad - openM.avgFingerRad) < 0.05) {
    errors.push('Minimal finger articulation delta between open and fist: ' + Math.abs(fistM.avgFingerRad - openM.avgFingerRad).toFixed(3));
  }

  return { dataUrl: sheet.toDataURL('image/jpeg', 0.92), jointCount, fingerJoints: fingerBones.length, metrics, errors };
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
  const res = await page.evaluate((opts) => window.renderPoseSheet(opts), {
    tile: tileSize,
    label: path.basename(modelPath),
  });
  const buf = Buffer.from(res.dataUrl.replace(/^data:image\/jpeg;base64,/, ''), 'base64');
  fs.writeFileSync(outPath, buf);
  console.log(`[${res.errors.length ? 'FAIL' : 'OK'}] ${outPath} (${res.jointCount} bones, ${res.fingerJoints} finger joints)`);
  for (const m of res.metrics) console.log(`  ${m.preset.padEnd(12)} avgFingerRad=${m.avgFingerRad}`);
  for (const e of res.errors) console.error(`  ERROR: ${e}`);
  if (res.errors.length) process.exit(1);
} finally {
  if (browser) await browser.close();
  server.close();
}
