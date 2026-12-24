# Structured production

For a new short from a shot list use the staged template. Existing projects retain their original engine. Write commands in PowerShell from the workspace. The example is silent.

```powershell
node kit/tools/new-project.mjs example-window --style anime-3d --cast Bento
Copy-Item kit/examples/window-bento.json projects/example-window/inputs/scene.json
node kit/tools/studio-run.mjs projects/example-window
```

## Pipeline

1. Choose a unique slug. Write inputs/scene.json. When present, it is the source of truth and studio-run compiles it over web/timeline.json. The first previous timeline is backed up in work. Keep a custom JS scene for actions needing one-off staging. Avoid mixing manual timeline edits with a recipe.
2. For a cheap preflight use node kit/tools/compile-scene.mjs projects/<slug>. Read work/cast.json only for unknown rigs. Numeric actors are zero-based cast indices. Use the generated names for rack anchors. End times are exclusive. Each beat is a shot. Durations, action at and duration are seconds relative to the beat. Exact grip contact and release fields inside L and R are absolute frames.
3. Run studio-run.mjs without flags. It audits ordered frames, renders or reuses a draft, checks blank frames and large cuts or freezes, writes work/qa-draft.json and out/studio-draft.mp4. Review contacts, gaze, cloth, camera continuity, dialogue and sound. Fix causes of flagged frames. Use render.mjs with frame ranges for local iterations. A timeline change can invalidate the complete render cache.
4. For a narrated master put the actual narration filename in the recipe. Match voice duration to the edit. Run node kit/tools/studio-run.mjs projects/<slug> --final. It renders 1080×1920 and verifies the H.264/AAC candidate against narration and mix before copying to out/studio-master.mp4. Preserve earlier exports under separate names. FFMPEG and PYTHON can override local executables. Keep the multilingual workflow for separate language versions. For wordless masters use the Foley-only mode below; a silent draft is for editorial review.

## Wordless release and first-pass contact contract

Use `--scene-contract` on a new slug to stage the audit engine and scaffold `web/scene-contract.json`. For an existing project, opt in on an isolated version. Never update a pinned old project as a side effect. A minimal example (JSON):

```json
{
  "version": 1,
  "checks": [
    {"id":"cart-right","kind":"grip","start":12,"end":110,"pads":["palm","index","thumb"],"maxGapMM":4,"maxPenetrationMM":3,"maxDriftMM":3,"opposition":{"pads":["index","thumb"],"minDegrees":110}},
    {"id":"closing-leaf","kind":"linear-panel","start":385,"end":464,"substeps":2}
  ]
}
```

- Frame ranges are inclusive, at the timeline fps. Name critical intervals; for a quiet scene without relevant contact provide a specific `noCriticalContacts` reason instead of an empty claim. Generated `window.sampleSceneContract(frame, ids)` poses the actual scene and calls each registered witness. On custom scenes use the same interface; run the same pose at fractional frames. Return an object keyed by ID. With integer/half-frame posing do not advance shot state implicitly or reset continuity at a camera cut. Split a sweep where geometry genuinely teleports.
- Grip: use `posedGrip({inverse,radius,halfLength,patches,anchor})` in `scene-contract.js`. The world-to-handle transform is rigid, the tube is centered on local +X, dimensions are in metres and anchor is the actual hand attachment point in world metres. Use named selected posed mesh vertex indices (at least three distinct ones per pad). Check third-closest support, deepest sampled penetration and object-local drift; use opposition for a true wrap, not for a flat touch. Calibrate limits by prop/rig, and run a known floating/penetrating sample. For now this probe covers held grips on finite cylinders; release and transition intent still need rendered review, and other unimplemented contact shapes are not automatically certified.
- Moving panel: return `{panel:{min,max},target:{min,max}}` in world metres with three coordinates per bound. Use the actual panel bounds and a meaningful target per body/garment part; a whole-character AABB can be too broad. The sweep solves linear interpolated AABB bounds continuously between poses. It is not swept triangle CCD and won't certify rotation, thin skin topology or motion unknown between samples. Add substeps and independent rendered checks where needed. For disjoint time ranges use separate checks, not one enlarged interval.
- A non-finite/absent required witness is **unmeasured** and blocks a full checked render. Reports include status, coverage, dimensions in millimetres or frame/millisecond crossing times, evaluator and contract hashes; see `work/scene-contract-review.json`. A subset render can be useful, but does not pass the whole contract. The engine cannot infer which checks an author skipped declaring.

For a wordless master, add at the recipe root (or in manual timeline.json):
```json
{
  "audioMode": "foley-only",
  "requiredFoley": ["cart-stop"],
  "soundCues": [
    {"id":"cart-stop","kind":"foley","file":"actual-cart.mp3","source":"creator / recording source","license":"CC0","sourceStart":0.12,"start":0.9,"duration":0.35}
  ]
}
```
Place official recorded excerpts in `inputs/`, keep source/rights records, set `kind: "ambience"` for optional room sound. `sourceStart`, `start` and `duration` are seconds. Only named actual recorded cues qualify as required effects. This mode prohibits narration, dialogue/speech and music fields; it cannot classify a mislabeled recording, so listen to each source and the rendered mix. The tool checks source excerpts are non-silent, then decodes H.264/AAC and checks picture timing against timeline frames and waveform timing against the mixed track including required effect windows. Preserve the usual narration path for spoken films.

**Release visual gate:** After the story outline, watch the actual encoded draft continuously at ~360×640, muted and normal speed. Verify action → consequence → reaction on first viewing, then inspect critical frames and neighboring motion at full scale. If someone can review without the premise, compare their retell. Note who reviewed; do not invent an independent viewer. After final encode watch/play decoded excerpts and listen to the delivered Foley and its exact contacts. Save the authored scene/cast, active skill hashes and engine snapshot for that export. `node kit/tools/prepare.mjs projects/<slug>/web --check` reports canonical parity without writing files; when intentionally pinned on an earlier snapshot note that explicitly. Do not replace approved staging in place.

## Scene controls

- Use set meadow or loft, weather clear, rain or snow, mood day, golden, dusk or night. The loft is a window set for front interior coverage. Avoid rear angles. For dense indoor action register extra set geometry. Reuse material, box and tube from studio-world.js. Rain darkens outdoor paths. It does not simulate fluids.
- Camera fields include intent, angles, side, focus, portrait, arc, elevation, dolly, lead, fov, grade (warm, cool or neutral), and rack as two anchor names. Use side 1 for the default axis. Check both ends of focus pulls. Choose different angles for consecutive shots.
- Supported action fields include emotion, smile, lookAt, L, R, walk, prop, reaction, jump and speech. For one walk use distance, zStart and optional rise in unscaled metres per ascending step. The generated treads follow straight +Z. Inspect toe clearance and do not combine stairs with floor-only falls. The engine blends stride profiles by cadence. Calibrate authored turns separately.
- A prop object has kind and optional side L/R. Use cup, phone, book or pen during an already-held interval. Matching consecutive props persist across cuts. Chair drives sit and stand. Wheel needs a world position such as [0,1.02,0.39]. Door needs a hinge position such as [0.94,0,0.35] for a solo right-handed actor at the origin. Stage the camera on a visible side. Verify palm, thumb, elbow and floor, especially for custom builds. The solver shares reach with torso and pelvis, not arbitrary multi-contact constraints. Use custom code for pickup, a page turn, handoff or precision writing.
- Speech is an array of [startSeconds,endSeconds,phone] relative to the action. Use aligned Indonesian or English phone boundaries or mouth classes a, i, u, e, o, m, f, s, rest. These are artistic approximations on calibrated MouthLine surfaces (Bento, Hana, Sora, Raka). Never assume a narration recording is character dialogue. No automatic transcription. Inspect lip poses and close-ups.
- Narration and soundCues refer to files in inputs. A sound cue uses file, start in seconds, db (default -20), pan (-1 to 1), distance in metres, room (0 to 1 for early reflections). Match licensed recordings to the shot. Never generate placeholder impacts or music. Step audio requires an approved recording bank. Check work/steps.json. No matching recordings means silence.
- The quality report flags issues, not a guarantee of visual quality. Keep critical tests in kit/tools/studio-release.test.mjs. New engine files must appear in prepare.mjs.
