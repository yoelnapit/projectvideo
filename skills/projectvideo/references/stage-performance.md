# Performance controls

Generate a fresh anime-3d project. Preserve local scene edits when upgrading existing projects. Use the script and supplied cast first. Reuse existing models, props, motion bank and sound recordings.

## Acting

In inputs/scene.json a named take expands into one action. Overrides replace whole fields, including prop and face. Example

```json
{
 "takes":{"tea":{"emotion":"tired","prop":{"kind":"cup","mass":0.32,"hot":true}}},
 "beats":[
  {"seconds":2,"actions":[{"actor":0,"take":"tea"},{"actor":1,"lookAtActor":0}]},
  {"seconds":2,"actions":[{"actor":0,"take":"tea","emotion":"worried"}]}
 ]
}
```

Watch the gaze, exhale, load shift and release at speed. Explicit face channels win. Leave camera lens and move unspecified for automatic reaction timing. Retain authored angles and the action line. Grip corrections sample finger segments and nearby triangles on rigid hand props. Check palm, sleeve, hair and other actors separately. Rebuild rigid prop groups after changing child transforms.

## Contact review

For cup, phone, pen and book, use the matching prop kind, side and mass. For wheel and door provide a reachable world position. Each hand on a fixed prop closes in stages. Keep the generated gripContacts hook. After a render inspect work/grip-review.json for the current audited range. Signed values are millimetres, negative inside, positive outside. Each pads array follows thumb to little finger, and gapMM is the minimum signed sampled distance. Gaps beyond ±1.5 mm for the nearest surface fail the generated frame audit. Other fingers can remain free by design. Verify thumb opposition, palm, prop edges and contact from a second view. An absent report means contact was not measured. Rigid distance proxies do not cover every mesh triangle, sleeve or prop decoration.

Use {"kind":"chair","armrests":true} for seated wrist support. Stage a clear approach, never traverse the chair. Outdoors rain accumulates a darker fabric tint and ballistic droplets on flat-ground walk contacts. Jog recovery uses walk end time. Inspect the stop and the next cut. Use licensed matching recordings only.

On compatible standard hands, cup, phone, book and pen use fitted hand surfaces during the hold. Set "profile":false on the prop to retain the skin solver. Articulated rigs and fixed controls use the skin solver. For profile reports require the thumb and at least three other pads within 1.5 mm (two others for pen), opposition ≤ −0.2 (dot product of opposing surface normals), and compressionMM ≤ 3. Inspect the wrist seam and silhouette with "camera":{"hand":"R","focus":0,"intent":"insert","angles":[24]} and a reverse view.

For a staged cup reach, lift and release allow at least two seconds with {"kind":"cup","pickup":true,"hot":true} on a supported actor. Other portable props begin in hand. Review approach and release outside the contact interval too. Run consecutive frames for swept chair checks because seeking resets the motion history.

## Fabrics and follow-through

New anime-3d projects load actual PNG pairs through loadTextiles after wardrobe setup. Keep restFiber on skinned meshes. Files in kit/engine/textures are seamless 1024 by 1024 tiles. Albedo is linear grayscale tint over the original dye. Surface R and G encode tangent slopes around 128, B stores roughness. Preserve linear sampling. WebGL blends three projections in bind space. Blender uses box mapping with bump from tint and roughness from B. Existing authored image maps take precedence. For custom tiles preserve the names and channel layout. The optional node kit/tools/bake-fabrics.mjs command regenerates and overwrites all twelve originals. Avoid running it over custom work. Check close-ups and moving fabric for seams, aliasing and swimming. Material names drive the procedural finish. Use Knit, Wool or Rib for knitwear, Denim or Chino for woven trousers, Leather for boots and bags, and Hair or Chestnut for locks. Preserve the original cut and skin weights. Verify stitching under grazing light and at delivery resolution. Check the shoulder seam, collar, strap and cuffs in motion. Inspect hair tips from the side while turning and stopping. The damped followThrough track uses directed poses, gravity and weather. It complements joint folds and the hem spring. It does not simulate individual strands or solve all cloth collisions. For new characters confirm Y-up bind geometry, free rear tips and correct joint weights before approving the rig.

## Rendering and review

Window dust and layered daylight apply to daytime loft interiors. Set windowLight to false to disable. For recorded footfalls only, inputs/sound.json accepts room set to small for early reflections. Keep unmatched steps silent. No background music by default.

Use Three.js for routine rendering. For experimental CPU path tracing of opaque scene meshes set PROJECTVIDEO_BLENDER to scene in PowerShell, run render.mjs on one draft frame first and restore the old environment value afterward. The 15000 object budget protects Blender. Sky and transparency depend on the plate, some textures use average colours, and procedural shaders differ. Check trees, face, atmospheric layers, grip and glass. Use hybrid cycles when set art needs to match exactly. Never combine backends within a shot.

For an approved comparison place the same edit and frame rate in inputs/baseline-draft.mp4 or baseline-master.mp4. Append -scene or -cycles before .mp4 for that backend. studio-run writes per-shot luma differences to work/qa-<mode>.json. Inspect flagged frames and adjacent motion at full size. A difference can indicate an intentional lighting change. Review eyes and finger contacts even if there are no flags.

Use per-frame or shot grade overrides for narrow revisions. Retain frame receipts and rerun full audits for delivery. Run node --test kit/tools/*.test.mjs and node kit/tools/benchmark.mjs after changing shared motion.
