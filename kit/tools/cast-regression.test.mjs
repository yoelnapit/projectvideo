import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkRig } from './check-rig.mjs';
import { auditCharacter } from './audit-character.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PRODUCTION_CAST = [
  { file: 'characters/humans/models/Bento-V15.glb', bones: 47, minMorphs: 14 },
  { file: 'characters/humans/models/Reza-V9.glb', bones: 47, minMorphs: 14 },
  { file: 'characters/humans/models/Bento-V11.glb', bones: 17, minMorphs: 6 },
];

for (const spec of PRODUCTION_CAST) {
  const full = path.join(ROOT, spec.file);
  test(`audit + 290-frame rig check: ${path.basename(spec.file)}`, async () => {
    const aud = auditCharacter(full);
    assert.deepEqual(aud.errors, [], `GLB errors: ${aud.errors.join('; ')}`);
    assert.equal(aud.bones, spec.bones);
    assert.ok(aud.morphs >= spec.minMorphs, `expected >=${spec.minMorphs} morphs, got ${aud.morphs}`);
    assert.equal(aud.deadBVs, 0, `expected 0 dead bufferViews, got ${aud.deadBVs}`);
    assert.equal(aud.deadMats, 0, `expected 0 unused materials, got ${aud.deadMats}`);
    assert.equal(aud.missingTangents, 0, `expected 0 missing tangents, got ${aud.missingTangents}`);

    const rig = await checkRig(full);
    assert.equal(rig.frames, 290);
    assert.ok(rig.maxSlipMm < 1.0, `planted foot slip ${rig.maxSlipMm}mm >= 1mm`);
  });
}
