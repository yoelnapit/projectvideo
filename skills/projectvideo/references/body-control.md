# Body motion

New templates stage straight walks before planning cameras. Reserve clear space for both feet, props and arms. Static boxes and other cast lanes are checked within ±60 cm of the original lane. Use walk.lockLane for authored blocking. Stairs and prop actors keep placement. If no lane fits, author another route and audit it. Moving objects still need choreography.

Use world-space reach targets and elbow poles in the existing acting system. solveBody shares excess reach between hips and spine, then repeats arm and leg IK. It keeps unreachable goals visible to the audit. For misses move the prop or add a step. Inspect silhouettes and contact transitions in draft.

Optional recorded motion
- Use a permitted Y-up BVH with neutral first frame and compatible local axes. Keep provenance in work/. Required joints are Spine, Head, LeftArm and RightArm or supported aliases.
- Run node kit/tools/import-bvh.mjs source.bvh projects/SLUG/inputs/take.json
- Put "captures":{"Hana":{"file":"take.json","start":12,"gain":0.5}} at the top level of inputs/scene.json, matching work/cast.json. Recompile with node kit/tools/compile-scene.mjs projects/SLUG.
- One additive clip per actor, start in frames, gain 0–1. Only torso, head and upper-arm swing deltas transfer. Verify axis directions and neutral pose. Legs, root, fingers, gaze and props remain directed. Skip mismatched clips.
- Re-run full frame audit before encoding. For engine checks run node --test kit/tools/body-control.test.mjs.
