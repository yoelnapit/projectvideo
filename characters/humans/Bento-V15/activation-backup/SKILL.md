---
name: projectvideo
description: Develop original cartoon shorts or produce narrated 3D anime videos using Blender cast, Three.js and painterly Ghibli-inspired storybook environments.
---

Read workspace AGENTS.md and README.md before production choices. Continue supplied material. Ask for ideas, script or audio if context is empty. A clear visual beat list starts wordless production; narrated production also needs the original voiceover.

**Performance** Reuse named takes for repeated actions. Keep automatic facial timing, grip checks and light passes. For scene tracing, reference comparison or action reuse load [performance controls](references/stage-performance.md) only when needed. Prefer a short tested movement over a long idle hold.

**Acting review** Keep inspectMouth on generated shots. After studio-run open work/acting-<mode>.html and check actual motion around key frames. For close-ups and speech see [face review](references/face-review.md).

**Film lighting** Keep generated filmLights, camera path samples and actor cues. Use `node kit/tools/context.mjs lighting`, `continuity` or `raytrace` for the relevant [film controls](references/film-light.md). Check one face, one contact and a cut in motion. Retain source records and honest production credits.

**Hybrid cinema** Keep Three.js as default. For optional Blender character passes, facial controls and extended motion consult [hybrid cinema](references/hybrid-cinema.md). Test a representative frame before expensive batches.

**Dynamics** For CMU clips, jog, partner gaze, office layout, lens controls, exposure checks and regression benchmarks load [motion and production checks](references/dynamics.md). Retain source credits.

**Visuals** Preserve generated artDirection and profile defaults. For daylight, slopes, grip limits or per-shot grading see [art direction](references/art-direction.md). Compare the same seed and frame after visual edits.

**Performance** Keep the generated performance layer. For motion banks, personality, grip loads, obstacle paths and visual QA read [performance](references/performance.md) only when needed. Use unique cast aliases or zero-based indices in scene recipes.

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

**Cast** Read relevant sections of [cast standards](references/cast-standard.md) for character creation, ears, clothing, lighting and gesture controls. Reuse GLBs. Bento defaults to V7 (fitted black beanie, black knit, faded blue jeans, black boots). Preserve earlier versions. Use dressCast before lighting, storybookLight and character-only outlines.

**Movement** Preserve validatePerformance, standingPose and blinkAt. Drive actions in seconds at timeline.fps, use world-space lookAt per cue and review real-time motion. See [acting](references/acting-skies.md) for reach targets and grip cues. Use timeline.walks and timeline.acting, raniDriver, planWalk at delivery fps and naturalWalkPose. Keep inspectNeckline, inspectHands, inspectBlocking, inspectMeshSet and motionAudit. Register blockers and contacts. Check consecutive frames within each shot for jumps, sudden reversals and crossing thin obstacles. Review contact poses and playback at real speed.

**Body reactions** Use timeline.reactions for supported stumbles and seated falls on level ground. See [active ragdoll](references/acting-skies.md). Preserve inspectBlocking for the skinned floor audit. Check timing, planted feet, clearance and recovery.

**Physics and scenery** Use [gravity and landmarks](references/acting-skies.md) for standing jumps, free flight and meadow variants. Set timeline.gravity in m/s² and landmark to cottage, mill or none. Leave time to prepare and settle. Review silhouette and contact at motion extremes.

**Consistency** Keep the same seed, cast versions, fps, cue timing and shot boundaries across editors. Keep motionAudit active across adjacent frames. Check foreground clearance, readable silhouettes, grounded buildings, atmospheric depth and moving light in draft.

**Budget** Read each topic once. Use compact test summaries, representative contact sheets and affected ranges during iteration. Run full audits before final encoding and verify each export.
