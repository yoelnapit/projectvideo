# Hybrid character rendering

Use generated projects only. Default WebGL is the fast painterly path. Preserve stageFrame, inspectFrame and camera coverage. Compare identical frames before selecting an optional Blender pass.

PowerShell, from workspace root

```powershell
$env:PROJECTVIDEO_BLENDER='eevee'
$env:PROJECTVIDEO_SAMPLES='8'
try {
  node kit/tools/studio-run.mjs projects/SLUG
} finally {
  Remove-Item Env:PROJECTVIDEO_BLENDER,Env:PROJECTVIDEO_SAMPLES
}
```

Select cycles for CPU path tracing. BLENDER_BIN can override the default Blender 5.1 executable. For a representative frame first, use node kit/tools/render.mjs projects/SLUG/web projects/SLUG/work/probe 22 --draft under the same environment. Draft defaults to 8 samples, final to 24. Compare the JPG base and .jpg.png composite. Check silhouettes, hands, hair, skin highlights, occlusion and consistency across motion. Never pass mixed frame sequences to the encoder. The runner uses separate folders and requires narration, full audit and verify_export.py for --final.

- The optional renderer bakes deformed actors, vertex colors, directional lights and fitted camera. Blender shades the cast only. The Three.js base retains scenery, foreground depth, props, contact shadows and ink. Cycles receives tagged set geometry, props and practical lights for secondary rays. Backgrounds remain WebGL. See [film lighting](film-light.md) for limits. No editable animation rig is exported. Exposure, textures, motion blur, transparency and DOF can differ between passes. Avoid unreviewed shots with translucent occluders. The silhouette overlap threshold is a sanity check, not a quality rating.
- The local bank now also includes 19 additive rotation channels for pelvis and both legs, shoulders, forearms and wrists. Source root motion is not copied. Authored paths, hands and planted feet retain priority. No clip looping or automatic interaction reconstruction.
- On compatible rigs, use action.face values from -1 to 1. Supported keys are browLiftL, browLiftR, browTiltL, browTiltR, cheekL, cheekR, cornerL, cornerR, jaw, width, pucker, squint, eyeX and eyeY. Start subtly. A look target overrides eye offsets. Check range on the actual actor.
- Prop correction uses fingertip spheres against approximate cup, phone, book and pen surfaces. Keep native proportions. Inspect the entire grasp and release. Planted ankle movements above 4 mm between consecutive audited frames fail review.
- Run node --test kit/tools/*.test.mjs and node kit/tools/benchmark.mjs after changes. Recheck both Blender modes when altering the bridge.
