# Film lighting for generated anime-3d projects

## Lighting and colour

Start from the generated scene. Set top-level inputs/scene.json fields. Omit palette for automatic weather, loft and mood selection. Available looks are goldenMemories, morningMeadow, quietRain, amberInterior, blueHour, moonlitDream, summerAdventure, lonelyCity, winterSilence and emotionalFinale. gradeStrength is 0–1 (default .81) and controls the cached 17³ colour table only. The table protects warm skin-like colours by hue. Check actual faces across cuts. Keep clothing, hair separation and shadow detail readable.

The fixed set contributes approximate bounced colour through probes computed once at load. Draft widths up to 540 use 4×4 probes with 12 rays each. Full size uses 7×7 with 32 rays each. Inspect work/render-review.json for the budget and sampled object count. Loft key follows the window. Mark custom stationary opaque meshes with userData.staticBounce in loft sets. Leave moving props out of the fixed field.

Use beat.camera.exposure as a positive multiplier up to 4. Optional camera.autoExposure samples 20%, 50% and 80% of a shot, tests a single correction against median brightness and rejects increased clipping on any sample. Keep it off for deliberate silhouettes. Check histograms visually after compositing.

## Continuity review

Use lookAtActor on the exact action. The cue takes priority over idle attention. Preserve explicit eyelines and catches before adding secondary motion. The camera estimates five walking positions, then follows actual anchors. Register set blockers and inspect hands and faces across cuts. For hot drinks use prop {"kind":"cup","hot":true,"mass":0.32} with mass in kg. Verify grip, release, liquid level and prop visibility throughout the action.

On rain exteriors, reflections use visible screen data and a flat ground approximation. Set reflections to false for ramps or distracting reflections. For edge shimmer, test temporal true. It redraws the preceding pose in each shot independently, rejects mismatched depth and colour, and resets at cuts. Compare the same seed, frame, camera and resolution before adopting it. Check trails during fast motion. Leave off for routine drafts.

Run studio-run, inspect work/qa-draft.json, the acting reel and the actual movie. Inspect blur, repeated gestures, clipped toes, broken gaze, prop overlap, colour jumps and frozen holds at playback speed. Review flags are advisory. Preserve provenance, voice and asset credits and required disclosures. Automated tests cannot certify artistic quality or platform labels.

## Ray tracing choices

Default Three.js uses raster shading, static ray samples and screen effects. For a hero shot first test two frames with the [hybrid procedure](hybrid-cinema.md). Cycles uses CPU path tracing, adaptive sampling, denoising and AgX for character rendering. Tag opaque set roots with userData.traceSet for indirect rays. Instances share geometry. Point lamps contribute. Set proxies have simplified materials and are hidden from the Blender camera. The final composite retains the Three.js background. Check shadows, outlines and hair alignment, especially under transparent foregrounds. Eevee skips proxy transfer.

Keep the same backend within an approved sequence. Audit all frames before master encoding and run verify_export.py with the supplied voice and master audio. Record sample count, profile, seed and overrides for revisions. No background music by default.
