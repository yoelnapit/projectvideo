# Production workflow

Read workspace README.md first. Set P=projects/<slug>, K=kit/tools. Use P/{inputs,web,work,out}. Preserve working edits and approved exports. For a handoff read cues and approved art first. Preserve cast, palette, voice map and timing. Inspect the affected shot and adjacent transitions. Reopen the full source if needed. For variants identify the active web folder from project notes.

**New story** Default to warm painterly 3D anime (Ghibli-inspired storybook aesthetic). Reuse consistent Blender characters from `characters/` (`Hana.glb`, `Sora.glb`, and pets) and build sets/props procedurally in Three.js (`projects/hana-sora-walk/web/scene.mjs` is the active 3D anime Ghibli reference). Record creative choices and deliberate differences. Plan hook, emotional turns, physical actions and payoff without imposing a fixed shot count.

**Timing** Decode the actual take, preserve tempo and ending, round to nearest frame. Align spoken anchors, speakers, forms of address, performance and sound cues. Flag uncertain timing. Update one cue sheet with inputs, shot bounds, contacts, reference paths and review results. Recheck dependent cues after changes.

**Preflight** Apply [blocking and clipping checks](blocking.md) when planning the cast and sets, wiring inspectFrame and reviewing motion. Record coverage and gaps by shot and locale.

**Build** Start new projects in one command with `node K/new-project.mjs <slug> [--style anime-3d|3d] [--cast Hana,Sora]`, or prepare fresh web folders with `node K/prepare.mjs P/web`. Use deterministic window.ready, renderFrame and inspectFrame (synchronous array of issues). For Ghibli-style 3D anime environments, use `createGhibliWorld` from `ghibli-env.js` (hand-painted gouache sky & cumulus clouds, layered aerial-perspective hills, hillside cottage, painterly foliage canopies, swaying wildflowers, volumetric sunbeams, and atmospheric depth fog) — never plain untextured green spheres. For human walking, always use `naturalWalkPose` from `rani-motion.js` and frame walking shots at a cinematic 3/4 tracking angle so stride, arm swing, and background parallax read naturally. For new adult casts compatible with Rani, run node K/context.mjs hybrid once. Add room for modular props. See [V16](hybrid.md). For procedural human.js use studio movement and add phone for handset grips. Preserve approved rigs. Check moving cloth, foot contacts and prop sweeps. Reuse shared decisions and inspect timing changes by locale. For illustrated casts stage cards and supports in perspective. Use solid props. Apply printLook via createFinish. Keep checkStage and movement checks enabled. Apply the [anatomy and room coverage checks](performance-and-staging.md#check-anatomy-and-room-coverage) to each applicable shot, including crouches, sleeve overlaps, tears and interior frame edges. Test density, occlusion, motion, grips and planted feet on actual poses. Compare reference poses for revisions.

**Review** Preview selected frames first. Check parallax, silhouettes, gaze and visible contact. Play the hardest moving beat with its mix at final cadence before full export. Share a sample and continue unless approval requested. If playback is unavailable inspect consecutive poses, measure audio and disclose. Keep stems separate. Check quiet, dense and ending cues.

**Deliver** Preview motion quickly with `--draft` (`540 × 960`) on `render.mjs`, then render the full range at 1080 × 1920, 30 fps unless requested otherwise. Reuse only verified unchanged frames. Encode H.264/AAC. Outside produce.py run python skills/projectvideo/scripts/verify_export.py final.mp4 voiceover.mp3 --master mix.wav. Inspect encoded opening, key contacts, full-size crop and ending. Resolve failures and report limits. Automated checks cannot approve art.

For bilingual or multilingual versions use [V13.1](multilingual.md) for planning, per-language staging and checked export.

## Context

From workspace root run node K/context.mjs <topics> once per needed set. No arguments lists topics. For [movement and story](story.md) request movement, story, sets or revision as needed. For [V8 humans](cinema.md) request acting3d, speech3d, props3d or cinema as needed. Use intake for new v3 plans and delivery for staging or exporting v3 plans ([full guide](v3.md)). Preserve legacy workflows. For illustrated full bodies use actors walking. Use audit for anatomy, export for delivery and [sound](score-and-sound.md) for mixing.

Start revisions with node K/context.mjs --project <slug> [web-folder] --shot N --brief. Read cues.md and approved art. Remove --brief for full shot details or omit both options for file locations. Scan counts cover the entire plan, near includes adjacent cut frames. Read all flagged items in the report before delivery. Open exact source ranges and dependencies as needed. Keep long logs and transcripts on disk.

Preview via python K/sheet.py <stills> <sheet.jpg> 4 --web <web-folder> --frames 0,25,50-54 --labels. Omit --web only for known-current frames. Use sheets for navigation and retain full review above.

