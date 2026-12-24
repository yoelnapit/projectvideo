---
name: projectvideo
description: Develop original cartoon shorts or produce narrated 3D anime videos using Blender cast, Three.js and painterly Ghibli-inspired storybook environments.
---

Read workspace AGENTS.md, README.md, [references/INDEX.md](references/INDEX.md), and `characters/humans/APPROVED_CAST.json` before production choices. Continue supplied material. Ask for ideas, script or audio if context is empty. A clear visual beat list starts wordless production; narrated production also needs the original voiceover.

## Golden Path (Every AI Model)

1. **Cast selection:** Always check `characters/humans/APPROVED_CAST.json` (`--cast Bento` → `Bento-V15.glb`, `--cast Reza` → `Reza-V9.glb`). Never pick legacy GLBs (`Bento-V4..V12`, `Reza-V8`, `rani-base`, `Rani-v4`) for new shorts.
2. **Scaffold:** `node kit/tools/new-project.mjs <slug> --cast Bento,Reza` (hardlinks cast GLBs by default to save disk; pass `--copy` to duplicate; preserves all audit hooks, `solveBody`, `inspectHands`, `inspectBlocking`, `inspectMouth`, `TIREDFOLKS_LIGHT_PRESETS`, and `HAND_PRESETS`).
3. **Universal PBR materials, CC0 assets & VFX (works for ANY story/location):**
   - For **any** room, lobby, restroom, cafe, office, rooftop, or street, use `pbr-materials.js` (`loadPbrMaterial('concrete'|'tile'|'plaster'|'asphalt'|'wood'|'metal'|'glass')` + `applyWorldScaleUv(geo, tileMeters)`) backed by real Poly Haven CC0 photo-scans auto-staged under `./pbr/` — NEVER flat untextured `MeshStandardMaterial({ color })` plastic on hero surfaces.
   - To pull additional CC0 textures, 3D glTF models, or HDRIs on demand for any new idea, run `node kit/tools/fetch-polyhaven.mjs <search|texture|model|hdri> <query_or_id>` (logs CC0 provenance in `assets/SOURCES.json`). Reuse beveled Blender GLBs under `assets/sets/` (`park_bench`, `streetlamp`, `cafe_table`, `cafe_chair`, `coffee_mug`).
   - Optionally set `timeline.lightPreset` (`nightDesk`, `overcastMorning`, `rainyDusk`, `warmCafe`) and reuse `HAND_PRESETS` (`relaxed`, `holdCup`, `holdPhone`, `pinchGrip`, `reachHandle`, `point`, `fist`, `open`).
   - For **smoke, vapor, rain, dust motes, light shafts, bokeh city lights, water, or puddles**, use the zero-history GPU shaders auto-staged in every project: `vfx-smoke.js` (`createSmokeRibbon`, `createSmokePlume`), `vfx-atmosphere.js` (`createRain`, `createDustMotes`, `createLightShaft`, `createBokehLights`), and `vfx-water.js` (`createWaterSurface`, `createPuddle`). NEVER use radial-gradient sprite dots or straight cone beams. All VFX, custom sky domes, and far water planes MUST carry `userData.sky = true` so `finish.js` / `animeOutline` skips them.
   - **Anti-empty-void & anti-flat-sticker art direction:** NEVER fake glowing windows with a flat solid `MeshBasicMaterial` rectangle — build a real recessed window with interior warm depth (walls, shelves, pendant lamps, glass tint). Every shot (wide, profile, close-up) MUST layer foreground/midground/background depth (distant silhouettes, `createBokehLights()`, and subtle `finish.js` cinema grading: `cinematic: true`, `film`, `halation`, `printGrain`, `inkStrength: 0.3..0.45`, and active `cinf` DOF).
   - **Seated & reaching acting (enforced by `preflight.mjs`):** For seated characters, ALWAYS layer `seatedIdlePose()` (`hands: 'lap'|'table'`, preserves incoming MoCap deltas with L/R asymmetry) so arms never mirror symmetrically or splay stiffly. For ANY prop reach, ALWAYS use `planReachActing()` + `lerpFingers()` (head/eyes lead → subtle torso lean → opposite-arm counterbalance → staggered finger curl → continuous cubic-Bezier `wristArc()` with breathing hold). NEVER use a hard boolean snap like `w > 0.3 ? HAND_PRESETS.holdCup : ...` or a vertical forklift `Math.max` crane arc!
4. **Locomotion, 8-clip CMU MoCap & composition (enforced by `preflight.mjs`):** NEVER write a custom `makeGait()` / lock `pelvisRoll: 0`, `pelvisYaw: 0`, or `shift: 0` / slide or hover both feet off the floor. Use `planWalk()` + `naturalWalkPose()` (or `planWalkSequence()`), layer real CMU MoCap clips auto-staged in `./motion/*.json` (`walk`, `walk_casual`, `jog`, `idle`, `turn`, `wave`, `lift`, `sit`) via `mocap-layer.js` (`loadMocapClip`, `applyMocapOverlay`, `crossfadeMocap`), keep `inspectLocomotion()` (catches hovering & stance-foot skating) + `inspectComposition()` (head-pole tangents), and keep `timeline.json` `direction.motion` honest.
5. **Preflight gate (mandatory before render):** `node kit/tools/preflight.mjs projects/<slug>` — scans `scene.mjs` **and** imported local `*.mjs` modules for fake gaits, unused `naturalWalkPose`, locked pelvis, idle-labeled walks, and missing `inspectLocomotion()`. Fix every `ERROR` before spending render time.
6. **Draft + visual inspection (mandatory):** `node kit/tools/render.mjs projects/<slug>/web projects/<slug>/out/draft <key-frames> --draft`, then **actually open and inspect** cut, contact, release, and close-up frames (never treat a green numerical audit as proof of visual quality).
7. **Final + export check:** Encode final MP4, run `python skills/projectvideo/scripts/verify_export.py <video.mp4>` (supports `--audio-mode narrated`, `foley-only`, and `silent --frames N`). Keep **no BGM by default** and **approved recorded Foley only** (otherwise silent).
8. **After any character GLB edit:** Run ALL four gates before promoting:
   - `node kit/tools/audit-character.mjs --strict <model.glb>`
   - `node kit/tools/check-rig.mjs <model.glb>`
   - `node kit/tools/expression-sheet.mjs <model.glb>` (visually inspect sheet)
   - `node kit/tools/pose-audit.mjs <model.glb>` (visually inspect sheet)
   - `node --test kit/tools/cast-regression.test.mjs kit/tools/mouth-surface.test.mjs`

**Performance** Keep the generated performance layer and reuse named takes for repeated actions. Keep automatic facial timing, grip checks, light passes, motion banks, personality, grip loads, obstacle paths and visual QA. Use unique cast aliases or zero-based indices in scene recipes. For scene tracing, reference comparison or action reuse load [performance controls](references/stage-performance.md) or [performance](references/performance.md) only when needed. Prefer a short tested movement over a long idle hold.

**Acting review** Keep inspectMouth on generated shots. After studio-run open work/acting-<mode>.html and check actual motion around key frames. For close-ups and speech see [face review](references/face-review.md).

**Film lighting** Keep generated filmLights, camera path samples and actor cues. Use `node kit/tools/context.mjs lighting`, `continuity` or `raytrace` for the relevant [film controls](references/film-light.md). Check one face, one contact and a cut in motion. Retain source records and honest production credits.

**Hybrid cinema** Keep Three.js as default. For optional Blender character passes, facial controls and extended motion consult [hybrid cinema](references/hybrid-cinema.md). Test a representative frame before expensive batches.

**Dynamics** For CMU clips, jog, partner gaze, office layout, lens controls, exposure checks and regression benchmarks load [motion and production checks](references/dynamics.md). Retain source credits.

**Visuals** Preserve generated artDirection and profile defaults. For daylight, slopes, grip limits or per-shot grading see [art direction](references/art-direction.md). Compare the same seed and frame after visual edits.

**Body motion** Keep generated stageLanes → capturePose → acting → solveBody and all audits. For BVH, blocked walks or wrist misses read [body-control](references/body-control.md). Never claim recorded motion without a real source.

**Ideas** Default to ten numbered titles with hook, twist and 2–3 beats. Verify history and separate folklore, disputes and fiction. Default to original non-graphic stories without political premises, living real subjects or brand mascots.

**Script** Match language. Aim for 20–30 seconds, cause, escalation and visible payoff. Separate speech from word count, duration and beats. Request clean MP3/WAV. Stop for writing-only tasks. For multilingual scripts or takes use [shared staging](references/multilingual.md), default ID and EN, separate exports.

**Story to draft** For timed narrative lines plus audio use [structured story](references/story-film.md) and studio-run.mjs. Review estimated cuts and camera repairs. Use one input recipe per project.

**Structured shorts** For new shot lists use [studio workflow and Scene Contract](references/studio-release.md) and kit/examples/window-bento.json. Compile inputs/scene.json with node kit/tools/studio-run.mjs projects/<slug> for an audited draft, then --final for either a narrated or foley-only master. Keep custom scene logic for unsupported actions. Avoid overwriting manual timelines.

**Production** Follow [workflow](references/production.md) and [blocking](references/blocking.md). Respect requested cast and style. Default to anime-3d, Hana or Hana/Sora, reusable Blender rigs and painterly Three.js worlds. Preserve portraits and stickers. Prefer V16 for compatible new adults. Captions on request. Ask before replacing 3D staging with layered 2D.

**Wordless Tiredfolks** Direct visible action, consequence, then reaction. Start on the hook, and keep causal elements in one shot or link them with a clear eye-line/action cut. Before polishing or final render, watch the actual moving decode at ~360×640 muted and at normal speed. Inspect exact contact and release frames separately. Do not present a storyboard, motion statistics, or a green audit as proof of visual quality. If practical obtain an unbriefed retell; otherwise identify review as your own.

**Critical contacts** Opt in with `new-project.mjs <slug> --scene-contract`. Register critical held pads and moving obstacles against final posed surfaces. A required missing witness blocks release; partial preview is not a full pass. Link intentional contact only to named surfaces and frames. Review the relevant viewport even after a numerical pass. Pin the tested kit, skill, cast and authored scene before render, then use read-only `prepare.mjs <web> --check` to report parity; compare affected shots before adopting a concurrent change.

**Direction** Select relevant [shot decisions](references/film-direction.md) via context.mjs for camera, light and settings. For 3D review [feature checks](references/feature-look.md) and relevant [anime details](references/anime-3d.md). Check moving cloth, gait, gaze, grips and occlusion.

**Context** Load relevant sections once. Use node kit/tools/context.mjs director palette scenery for selected topics or --project SLUG WEB --shot N --brief for revisions. Read only changed shots, dependencies and flagged ranges first. Expand on ambiguity. Keep full audits, visual review and export checks.

**Shared defaults for every model** Start new shorts with `node kit/tools/new-project.mjs <slug>`. Preserve timeline-driven beats, samplePlants, inspectMeshSet and blocking hooks. Use naturalWalkPose with staggered starts and distinct cadence. Keep character identity through silhouette, posture and expression. Check hem, wrist and hair in motion. Compose layered depth with a story-specific landmark and directional light. Set shots[].direction.intent (establish, dialogue, reaction, reveal, insert, farewell), angles and focus per beat. Hold reactions, maintain the action line, cut on motivation. Aim for roughly four beats per 10 seconds when appropriate. Author close framing and moving anchors for the actual action. Register solid props and validate hand contacts. Inspect cuts and contact frames visually even after automated checks.

**Sound** No BGM unless requested. Follow references/score-and-sound.md. Audit the entire timeline in order. Check work/steps.json and mix work/steps.wav only when matched. Keep unmatched events silent. Never substitute synthesized knocks. Listen to the mix before delivery.

**Cast** Read relevant sections of [cast standards](references/cast-standard.md) for character creation, ears, clothing, lighting and gesture controls. Reuse GLBs and validate new or updated GLBs with `node kit/tools/audit-character.mjs <model.glb>` and `node kit/tools/check-rig.mjs <model.glb>`. Bento defaults to approved V15 (original V12 hand proportions, 47-bone rig, 14 facial morphs, fitted black beanie, black knit, faded blue jeans, black boots). Preserve earlier versions; do not apply temporary boot repairs or rebuild the hands. Use native finger articulation and verify posed prop contacts per scene. Reza defaults to approved V9 (smoothed dark brown Detroit cotton duck work jacket with back yoke stitch, black tee, real matte washed black denim with folded hem lip, feathered tight curls and fade; 47-bone native rig, 14 facial morphs, 20 vertex tangents, zero dead bufferViews). Preserve earlier versions; do not rebuild the hair or add procedural finger bones. Use dressCast before lighting, storybookLight and character-only outlines.

**Movement** Preserve validatePerformance, standingPose and blinkAt. Drive actions in seconds at timeline.fps, use world-space lookAt per cue and review real-time motion. See [acting](references/acting-skies.md) for reach targets and grip cues. Use timeline.walks and timeline.acting, raniDriver, planWalk at delivery fps and naturalWalkPose. Keep inspectNeckline, inspectHands, inspectBlocking, inspectMeshSet and motionAudit. Register blockers and contacts. Check consecutive frames within each shot for jumps, sudden reversals and crossing thin obstacles. Review contact poses and playback at real speed.

**Body reactions** Use timeline.reactions for supported stumbles and seated falls on level ground. See [active ragdoll](references/acting-skies.md). Preserve inspectBlocking for the skinned floor audit. Check timing, planted feet, clearance and recovery.

**Physics and scenery** Use [gravity and landmarks](references/acting-skies.md) for standing jumps, free flight and meadow variants. Set timeline.gravity in m/s² and landmark to cottage, mill or none. Leave time to prepare and settle. Review silhouette and contact at motion extremes.

**Consistency** Keep the same seed, cast versions, fps, cue timing and shot boundaries across editors. Keep motionAudit active across adjacent frames. Check foreground clearance, readable silhouettes, grounded buildings, atmospheric depth and moving light in draft.

**Budget** Read each topic once. Use compact test summaries, representative contact sheets and affected ranges during iteration. Run full audits before final encoding and verify each export.

