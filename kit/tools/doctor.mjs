/**
 * One-command environment, toolchain, skill-parity, and repository health check for ProjectVideo.
 * Usage: node kit/tools/doctor.mjs [--json]
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const asJson = process.argv.includes('--json');

function checkCmd(cmd, args = ['--version']) {
  try {
    const out = execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
    return { ok: true, detail: out.split(/\r?\n/)[0] };
  } catch (e) {
    return { ok: false, detail: e.code === 'ENOENT' ? 'not found on PATH' : (e.stderr || e.message).trim().split(/\r?\n/)[0] };
  }
}

function sha10(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex').slice(0, 10);
}

function listFilesRec(dir, base = dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === '__pycache__' || ent.name.endsWith('.pyc')) continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) listFilesRec(full, base, out);
    else out.push(path.relative(base, full));
  }
  return out;
}

const checks = [];
const push = (name, status, detail) => checks.push({ name, status, detail });

// Core runtimes
push('node', 'OK', process.version);
const py = checkCmd('python', ['--version']);
push('python', py.ok ? 'OK' : 'FAIL', py.detail);
if (py.ok) {
  const pil = checkCmd('python', ['-c', 'import PIL; print("PIL " + PIL.__version__)']);
  push('python:PIL', pil.ok ? 'OK' : 'WARN', pil.detail);
  const np = checkCmd('python', ['-c', 'import numpy; print("numpy " + numpy.__version__)']);
  push('python:numpy', np.ok ? 'OK' : 'WARN', np.ok ? np.detail : 'missing (needed for quality.py / test_direct.py / test_multi.py)');
}
function findFfmpeg() {
  const direct = checkCmd('ffmpeg', ['-version']);
  if (direct.ok) return direct;
  if (process.platform === 'win32') {
    try {
      const regPath = execFileSync('powershell', ['-NoProfile', '-Command',
        '[Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [Environment]::GetEnvironmentVariable("Path","User")'],
        { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
      for (const dir of regPath.split(';').filter(Boolean)) {
        const cand = path.join(dir, 'ffmpeg.exe');
        if (fs.existsSync(cand)) {
          const r = checkCmd(cand, ['-version']);
          if (r.ok) return { ok: true, detail: `${r.detail} (via User PATH; restart shell to refresh)` };
        }
      }
    } catch { /* fall through */ }
  }
  return direct;
}
const ff = findFfmpeg();
push('ffmpeg', ff.ok ? 'OK' : 'WARN', ff.ok ? ff.detail : 'not on PATH (needed for MP4 encode & verify_export.py)');

// Chrome & Playwright
const chrome = path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Google', 'Chrome', 'Application', 'chrome.exe');
const chromePath = process.env.VIDEOAI_CHROME || (process.platform === 'win32' && fs.existsSync(chrome) ? chrome : '');
push('chrome', chromePath ? 'OK' : 'WARN', chromePath || 'not found at default path');

const bundledPW = path.join(path.dirname(path.dirname(process.execPath)), 'node_modules', 'playwright');
const runtimePW = path.join(homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const pwPath = process.env.VIDEOAI_PLAYWRIGHT || [bundledPW, runtimePW].find(p => fs.existsSync(p));
push('playwright', pwPath ? 'OK' : 'WARN', pwPath || 'fallback to global module resolution');

// Blender
const blender = 'C:\\Program Files\\Blender Foundation\\Blender 5.1\\blender.exe';
push('blender-5.1', fs.existsSync(blender) ? 'OK' : 'WARN', fs.existsSync(blender) ? blender : 'not found at default path');

// Git safety net
if (!fs.existsSync(path.join(ROOT, '.git'))) {
  push('git', 'WARN', 'no .git repo (recommended for code rollback)');
} else {
  const head = checkCmd('git', ['-C', ROOT, 'rev-parse', '--short', 'HEAD']);
  push('git', head.ok ? 'OK' : 'WARN', head.ok ? `.git clean HEAD @ ${head.detail}` : '.git present but no commits yet (create an initial commit for rollback)');
}

// 3-root skill parity
const skillRoots = [
  path.join(ROOT, 'skills/projectvideo'),
  path.join(ROOT, '.agents/skills/projectvideo'),
  path.join(homedir(), '.codex/skills/projectvideo'),
];
const relSet = new Set();
for (const r of skillRoots) for (const rel of listFilesRec(r)) relSet.add(rel);
const drifted = [];
for (const rel of [...relSet].sort()) {
  const hs = skillRoots.map(r => {
    const p = path.join(r, rel);
    return fs.existsSync(p) ? sha10(p) : 'MISSING';
  });
  if (new Set(hs).size > 1) drifted.push(rel);
}
push('skill-parity', drifted.length === 0 ? 'OK' : 'WARN', drifted.length === 0 ? `${relSet.size}/${relSet.size} files synced across 3 roots` : `${drifted.length} drifted: ${drifted.slice(0, 5).join(', ')}`);

// Engine staging & Approved Cast sanity
push('approved-cast', fs.existsSync(path.join(ROOT, 'characters/humans/APPROVED_CAST.json')) ? 'OK' : 'WARN', 'characters/humans/APPROVED_CAST.json');

if (asJson) {
  console.log(JSON.stringify({ root: ROOT, checks }, null, 2));
} else {
  const failCount = checks.filter(c => c.status === 'FAIL').length;
  const warnCount = checks.filter(c => c.status === 'WARN').length;
  console.log(`ProjectVideo Doctor — ${failCount} FAIL, ${warnCount} WARN, ${checks.length - failCount - warnCount} OK`);
  for (const c of checks) {
    console.log(`  [${c.status.padEnd(4)}] ${c.name.padEnd(15)} ${c.detail}`);
  }
  if (failCount) process.exit(1);
}
