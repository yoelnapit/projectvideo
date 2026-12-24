/**
 * Unified pre-render preflight & anti-robotic quality gate for ProjectVideo productions.
 * Usage: node kit/tools/preflight.mjs projects/<slug> [--strict] [--json]
 *
 * Checks:
 *  1) Kit parity (`prepare.mjs <web> --check`)
 *  2) GLB hygiene (`audit-character.mjs` on every GLB in timeline.cast)
 *  3) Headless 290-frame rig & slip test (`checkRig`) on every human GLB
 *  4) Authored scene + imported local module analysis (REAL call-sites, NOT comments/imports):
 *     - Rejects custom fake gaits (e.g. `function makeGait(...)`)
 *     - Rejects importing `naturalWalkPose` / `planWalk` without calling them
 *     - Rejects locking `pelvisRoll: 0` / `pelvisYaw: 0` / `shift: 0` in walking scenes
 *     - Rejects `timeline.json` marking ALL shots `idle` when authored code moves/walks actors
 *     - Verifies real calls to `solveBody(`, `inspectBlocking(`, `inspectHands(`, `createFinish(`
 *  5) `scene-contract.json` validity if `sceneContractRequired === true`
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { auditCharacter } from './audit-character.mjs';
import { checkRig } from './check-rig.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ENGINE_DIR = path.resolve(HERE, '../engine');
const PET_FILES = new Set(['Miso.glb', 'Biscuit.glb', 'Frost.glb', 'Rani-v4.glb']);

const ENGINE_FILES = new Set([
  ...fs.readdirSync(ENGINE_DIR).filter(f => /\.(js|mjs)$/.test(f)),
  'blocking-clearance.mjs',
]);

function stripComments(code) {
  return code
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:\\])\/\/[^\n]*/g, '$1');
}

function collectLocalAuthoredModules(webDir, entryFile) {
  const seen = new Set();
  const out = [];
  function visit(file) {
    if (seen.has(file) || !fs.existsSync(file)) return;
    seen.add(file);
    const rel = path.relative(webDir, file);
    if (ENGINE_FILES.has(path.basename(file)) || rel.startsWith('lib' + path.sep)) return;
    const raw = fs.readFileSync(file, 'utf8');
    out.push({ file, rel, raw, code: stripComments(raw) });
    for (const m of raw.matchAll(/from\s+['"](\.\/[^'"]+\.(?:js|mjs))['"]/g)) {
      visit(path.resolve(path.dirname(file), m[1]));
    }
    for (const m of raw.matchAll(/import\s*\(\s*['"](\.\/[^'"]+\.(?:js|mjs))['"]\s*\)/g)) {
      visit(path.resolve(path.dirname(file), m[1]));
    }
  }
  visit(entryFile);
  return out;
}

const args = process.argv.slice(2);
const strict = args.includes('--strict');
const asJson = args.includes('--json');
const projArg = args.find(a => !a.startsWith('--'));
if (!projArg) {
  console.error('Usage: node kit/tools/preflight.mjs projects/<slug> [--strict] [--json]');
  process.exit(2);
}

const projDir = path.resolve(projArg);
const webDir = path.join(projDir, 'web');
const errors = [];
const warnings = [];
const info = [];

// 1) Kit parity check
try {
  execFileSync(process.execPath, [path.join(HERE, 'prepare.mjs'), webDir, '--check'], { stdio: 'pipe' });
  info.push('prepare --check: OK (parity clean)');
} catch {
  warnings.push('prepare --check drift detected (run prepare.mjs to inspect/sync)');
}

// 2) Timeline & cast audit
const timelinePath = path.join(webDir, 'timeline.json');
let timeline = null;
if (!fs.existsSync(timelinePath)) {
  errors.push('Missing web/timeline.json');
} else {
  timeline = JSON.parse(fs.readFileSync(timelinePath, 'utf8'));
  const castFiles = [...new Set(timeline.cast || [])];
  for (const file of castFiles) {
    const full = path.join(webDir, file);
    if (!fs.existsSync(full)) {
      errors.push(`Missing cast GLB: ${file}`);
      continue;
    }
    const aud = auditCharacter(full);
    for (const e of aud.errors) errors.push(`${file}: ${e}`);
    for (const w of aud.warnings) warnings.push(`${file}: ${w}`);
    info.push(`audit ${file}: ${aud.sizeMB} MB | ${aud.tris} tris | ${aud.bones} bones | ${aud.morphs} morphs`);
    if (!PET_FILES.has(file)) {
      try {
        const rig = await checkRig(full);
        info.push(`rig ${file}: ${rig.frames} frames OK (maxSlip=${rig.maxSlipMm}mm)`);
      } catch (err) {
        errors.push(`rig ${file}: ${err.message}`);
      }
    }
  }
  if (timeline.sceneContractRequired) {
    const scPath = path.join(webDir, 'scene-contract.json');
    if (!fs.existsSync(scPath)) {
      errors.push('sceneContractRequired=true but missing web/scene-contract.json');
    } else {
      const sc = JSON.parse(fs.readFileSync(scPath, 'utf8'));
      info.push(`scene-contract.json: ${(sc.checks || []).length} checks defined`);
    }
  }
}

// 3) Deep static & anti-robotic audit across scene.mjs + imported local authored modules
const scenePath = path.join(webDir, 'scene.mjs');
if (!fs.existsSync(scenePath)) {
  errors.push('Missing web/scene.mjs');
} else {
  const modules = collectLocalAuthoredModules(webDir, scenePath);
  const combined = modules.map(m => m.code).join('\n');
  info.push(`authored modules scanned: ${modules.map(m => m.rel).join(', ')}`);

  // Required real function call-sites (not comments/imports)
  for (const fn of ['solveBody', 'inspectBlocking', 'inspectHands', 'createFinish']) {
    if (!new RegExp(`\\b${fn}\\s*\\(`).test(combined)) {
      warnings.push(`Missing real call to ${fn}() across authored modules`);
    }
  }

  // Custom fake gait bypass check
  const fakeGaitHits = [];
  for (const m of modules) {
    const hit = m.code.match(/\bfunction\s+(\w*gait\w*)\s*\(/i);
    if (hit) fakeGaitHits.push(`${m.rel}:${hit[1]}()`);
  }
  if (fakeGaitHits.length) {
    errors.push(`Custom fake gait detected (${fakeGaitHits.join(', ')}) — use planWalk() + naturalWalkPose() or planWalkSequence() instead`);
  }

  // Imported but never called check
  const importedNWP = /\bimport\s*\{[^}]*\bnaturalWalkPose\b[^}]*\}\s*from/.test(combined);
  const calledNWP = /\bnaturalWalkPose\s*\(/.test(combined) || /\bplanWalkSequence\s*\(/.test(combined);
  if (importedNWP && !calledNWP) {
    errors.push('naturalWalkPose is imported but never called (dead import / custom gait bypass)');
  }
  const importedPW = /\bimport\s*\{[^}]*\bplanWalk\b[^}]*\}\s*from/.test(combined);
  const calledPW = /\bplanWalk\s*\(/.test(combined) || /\bplanWalkSequence\s*\(/.test(combined);
  if (importedPW && !calledPW) {
    errors.push('planWalk is imported but never called');
  }

  // Detect locked pelvis / zeroed weight shift in walking/moving scenes
  const hasWalkOrMove = fakeGaitHits.length > 0 || calledNWP || calledPW || /\.root\.position\.set\s*\(/.test(combined);
  if (hasWalkOrMove) {
    const locks = [];
    if (/\bpelvisRoll\s*:\s*0(?:\.0+)?\b/.test(combined)) locks.push('pelvisRoll:0');
    if (/\bpelvisYaw\s*:\s*0(?:\.0+)?\b/.test(combined)) locks.push('pelvisYaw:0');
    if (/\bshift\s*:\s*0(?:\.0+)?\b/.test(combined)) locks.push('shift:0');
    if (locks.length && (fakeGaitHits.length > 0 || !calledNWP)) {
      errors.push(`Locked pelvis / zeroed weight shift (${locks.join(', ')}) in moving scene without naturalWalkPose()`);
    } else if (locks.length) {
      warnings.push(`Explicit zeroed pelvis/weight override detected (${locks.join(', ')}) — verify in motion`);
    }

    if (!/\binspectLocomotion\s*\(/.test(combined)) {
      warnings.push('No inspectLocomotion() runtime check detected in authored modules (recommended for anti-robotic QA)');
    }
  }

  // Discourage radial-gradient sprite-dot smoke in favor of vfx-smoke.js
  if (/createRadialGradient/.test(combined) && /\b(smokeTex|emberWisps|exhaleWisps|makeSmokeTex)\b/.test(combined) && !/\bcreateSmoke(?:Ribbon|Plume)\s*\(/.test(combined)) {
    warnings.push('Radial-gradient sprite smoke detected — prefer vfx-smoke.js (createSmokeRibbon / createSmokePlume) to avoid dotted beads and cone plumes');
  }

  // Anti-robotic seated/reach acting checks (prevents 1-frame finger snaps & uncoordinated crane arms)
  if (/\?\s*HAND_PRESETS\.\w+\s*:/.test(combined)) {
    errors.push('Hard boolean snap to HAND_PRESETS detected (e.g. `w > 0.3 ? HAND_PRESETS.holdCup : ...`) — use lerpFingers() or planReachActing() for smooth staggered motion');
  }
  if (/\breachWrist\s*\(/.test(combined) && !/\bplanReachActing\s*\(/.test(combined) && !/\blerpFingers\s*\(/.test(combined)) {
    warnings.push('reachWrist() called without planReachActing() or lerpFingers() — ensure head/eyes lead, torso leans, and fingers ease smoothly');
  }

  // Warn when custom sky/ocean ShaderMaterial misses userData.sky = true (causes black ink band over horizon/smoke in finish.js)
  if (/\b(skyGeo|skyMat|oceanGeo|oceanMat)\b/.test(combined) && !/userData\.sky\s*=\s*true/.test(combined) && !/\bcreateWaterSurface\s*\(/.test(combined)) {
    warnings.push('Custom sky/ocean geometry detected without userData.sky = true — finish.js may draw a dark ink band across the horizon/smoke');
  }

  // Timeline honesty check: ALL shots labeled 'idle' while authored code clearly walks/translates actors
  if (timeline && Array.isArray(timeline.shots) && timeline.shots.length >= 2) {
    const allIdle = timeline.shots.every(s => {
      const mo = s.direction?.motion;
      return Array.isArray(mo) && mo.length > 0 && mo.every(k => String(k).toLowerCase() === 'idle');
    });
    const hasCustomMotionCode = fakeGaitHits.length > 0
      || Object.keys(timeline.walks || {}).length > 0
      || calledNWP
      || /\.root\.position\.set\s*\([^)]*[^0-9.\s,)]/.test(combined);
    if (allIdle && hasCustomMotionCode) {
      errors.push(`timeline.json labels all ${timeline.shots.length} shots as "idle", contradicting animated/walking scene code`);
    }
  }
}

const report = { project: projArg, errors, warnings, info };
if (asJson) {
  console.log(JSON.stringify(report, null, 2));
} else {
  const tag = errors.length ? 'FAIL' : warnings.length ? 'WARN' : 'PASS';
  console.log(`[${tag}] Preflight ${projArg}`);
  for (const line of info) console.log(`  OK:    ${line}`);
  for (const w of warnings) console.log(`  WARN:  ${w}`);
  for (const e of errors) console.log(`  ERROR: ${e}`);
}
if (errors.length || (strict && warnings.length)) process.exit(1);
