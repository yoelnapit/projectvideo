# Bento V10 — boot and ankle repair
Source: ../models/Bento-V9.glb (preserved exactly).
- The Automatic Door V8 uses the revised boot collar, matching shin-to-foot weight gradient, corrected sock radius/height and denim hem. Those exact fixes are baked into V10, not applied by a scene.
- 88 solid top-cap triangles removed, replaced with open annular collar and inner lining; 264 collar vertices added.
- Sock and boot shaft share identical height-dependent shin/foot skin weights, soles stay foot-driven. Eight malformed facial morph accessors in denim/sock repaired as correctly-sized zero deltas. UV seam COLOR_1 values on hat duplicated from original without a visual change.
- 17 bones, Blink and Smile, 27 embedded texture images. All original binary payload preserved in source prefix.
- Blender source: Bento-V10.blend (imported from validated V10 GLB, images packed).
- Test: 1,187 Door V8 poses at half-frame intervals, 290 standard walks with right and left leads; no collar intersection in tested poses, no warnings in generic walk. No runtime shoe repair is used in this studio.
- Use `node kit/tools/new-project.mjs <slug> --cast bento-v10`. Default Bento remains V9 pending visual acceptance.
- Source texture provenance and license: ../Bento-V9/SOURCES.md. No new external texture assets.
