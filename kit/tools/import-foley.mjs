/**
 * Convert a licensed real-world Foley recording (.wav/.ogg/.mp3/.flac) into the exact
 * ProjectVideo Foley spec: mono PCM16 WAV @ 48 kHz, standard 44-byte header, <= 1.0s,
 * onset-trimmed, saved in `kit/foley/` and registered in `kit/foley/recordings.json`
 * with `approved: false` until the user listens and confirms rights.
 *
 * Usage:
 *   node kit/tools/import-foley.mjs <input> --surface wood --footwear boots --source "<URL>" --license "CC0" [--out wood-boots-01.wav] [--approve]
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const FOLEY_DIR = path.join(ROOT, 'kit/foley');
const MANIFEST = path.join(FOLEY_DIR, 'recordings.json');

function resolveFfmpeg() {
  try {
    execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' });
    return 'ffmpeg';
  } catch {
    if (process.platform === 'win32') {
      const reg = execFileSync('powershell', ['-NoProfile', '-Command',
        '[Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [Environment]::GetEnvironmentVariable("Path","User")'],
        { encoding: 'utf8' }).trim();
      for (const dir of reg.split(';').filter(Boolean)) {
        const cand = path.join(dir, 'ffmpeg.exe');
        if (fs.existsSync(cand)) return cand;
      }
    }
    throw new Error('ffmpeg not found on PATH or User registry PATH');
  }
}

function parseArgs(argv) {
  const input = argv[0];
  if (!input || input.startsWith('--')) {
    throw new Error('Usage: node kit/tools/import-foley.mjs <input> --surface <s> --footwear <f> --source <url> --license <lic> [--out name.wav] [--approve]');
  }
  const opts = { input, approve: false };
  for (let i = 1; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--surface') opts.surface = argv[++i];
    else if (a === '--footwear') opts.footwear = argv[++i];
    else if (a === '--source') opts.source = argv[++i];
    else if (a === '--license') opts.license = argv[++i];
    else if (a === '--out') opts.out = argv[++i];
    else if (a === '--approve') opts.approve = true;
    else throw new Error(`Unknown flag: ${a}`);
  }
  for (const k of ['surface', 'footwear', 'source', 'license']) {
    if (!opts[k]) throw new Error(`Missing required option: --${k}`);
  }
  return opts;
}

const opts = parseArgs(process.argv.slice(2));
if (!fs.existsSync(opts.input)) throw new Error(`Input not found: ${opts.input}`);
fs.mkdirSync(FOLEY_DIR, { recursive: true });
const existing = fs.existsSync(MANIFEST) ? JSON.parse(fs.readFileSync(MANIFEST, 'utf8')) : [];
if (!Array.isArray(existing)) throw new Error('recordings.json must be a JSON array');

const idx = existing.filter(e => e.surface === opts.surface && e.footwear === opts.footwear).length + 1;
const outName = opts.out || `${opts.surface}-${opts.footwear}-${String(idx).padStart(2, '0')}.wav`;
if (!/^[a-z0-9._-]+\.wav$/i.test(outName)) throw new Error(`Invalid output filename: ${outName}`);
const outPath = path.join(FOLEY_DIR, outName);

const ffmpeg = resolveFfmpeg();
// Standard mono 48 kHz PCM16 WAV, trim leading silence & cap duration at 1.0s, strip metadata chunks for strict 44-byte header.
execFileSync(ffmpeg, [
  '-y', '-i', opts.input,
  '-af', 'silenceremove=start_periods=1:start_threshold=-42dB,atrim=0:1.0,asetpts=PTS-STARTPTS',
  '-ac', '1', '-ar', '48000', '-c:a', 'pcm_s16le', '-bitexact', '-fflags', '+bitexact',
  '-map_metadata', '-1',
  outPath,
], { stdio: 'inherit' });

const buf = fs.readFileSync(outPath);
const headerCheck = buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WAVE' && buf.toString('ascii', 36, 40) === 'data';
if (!headerCheck) throw new Error(`Generated WAV does not have a standard 44-byte header: ${outPath}`);

const entry = {
  file: outName,
  surface: opts.surface,
  footwear: opts.footwear,
  source: opts.source,
  license: opts.license,
  approved: opts.approve,
};
const filtered = existing.filter(e => e.file !== outName);
filtered.push(entry);
fs.writeFileSync(MANIFEST, JSON.stringify(filtered, null, 2) + '\n', 'utf8');
console.log(`Imported ${outName} (${buf.length} bytes, approved=${opts.approve}). Listen and confirm before setting approved=true.`);
